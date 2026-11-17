import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, effect, inject, linkedSignal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../services/auth.service';

/** Blocs de l'accueil que la personne peut ordonner ou masquer (mêmes clés que `UserPreferences::HOME_BLOCKS` côté serveur). */
export const HOME_BLOCKS = ['post', 'todo', 'situation', 'screens'] as const;
export type HomeBlockKey = (typeof HOME_BLOCKS)[number];

export type ThemePref = 'light' | 'dark' | 'system';
export type DensityPref = 'compact' | 'standard' | 'large';

/**
 * « Mon espace » : réglages personnels d'un compte, enregistrés côté serveur (ils suivent la personne d'un appareil à l'autre).
 * Document CREUX : une clé absente = « pas de choix, valeur par défaut du profil » ; `pins: []` = « j'ai choisi de n'épingler rien ».
 */
export interface UserPrefs {
  theme?: ThemePref;
  /** Confort d'affichage (absent = « Normal »). Un appareil peut en choisir un autre pour lui seul (DensityService). */
  density?: DensityPref;
  /** Mode découverte (absent = activé). */
  guide?: boolean;
  /** Adresses des écrans épinglés, dans l'ordre choisi. */
  pins?: string[];
  home?: { order?: HomeBlockKey[]; hidden?: HomeBlockKey[] };
  /** Écran où l'application s'ouvre à la connexion (absent = l'accueil). */
  landing?: string;
  /** Vues mémorisées par écran (« parcours:scope » → « all »). Un mot de filtre, jamais une donnée de patient. */
  views?: Record<string, string>;
}

/** Changement partiel : `null` retire le réglage (retour au défaut) ; `views` se fusionne entrée par entrée. */
export type PrefsPatch = { [K in Exclude<keyof UserPrefs, 'views'>]?: UserPrefs[K] | null } & { views?: Record<string, string | null> };

/** Même fusion que le serveur : une clé présente remplace, `null` retire, `views` se fusionne par entrée. */
export function applyPatch(base: UserPrefs, patch: PrefsPatch): UserPrefs {
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (key === 'views') {
      const views: Record<string, string> = { ...(base.views ?? {}) };
      for (const [name, v] of Object.entries(value as Record<string, string | null>)) {
        if (v === null) delete views[name];
        else views[name] = v;
      }
      if (Object.keys(views).length) out['views'] = views;
      else delete out['views'];
    } else if (value === null || value === undefined) {
      delete out[key];
    } else {
      out[key] = value;
    }
  }
  return out as UserPrefs;
}

/** Cumule deux changements en attente de départ (les `null` sont conservés : ils doivent encore partir au serveur). */
export function combinePatch(a: PrefsPatch, b: PrefsPatch): PrefsPatch {
  const out: Record<string, unknown> = { ...a };
  for (const [key, value] of Object.entries(b)) {
    out[key] = key === 'views' ? { ...((a.views as object) ?? {}), ...(value as object) } : value;
  }
  return out as PrefsPatch;
}

const SAVE_DELAY_MS = 400;
const RETRY_DELAY_MS = 15_000;
const LEGACY_PINS = 'medicure.nav.pins';
const LEGACY_GUIDE = 'medicure.guide';
const LEGACY_THEME = 'medicure.theme.v1';
const PATH = /^\/(?!\/)[A-Za-z0-9/_-]*$/;

/**
 * Réglages personnels du compte connecté (épinglés, mode découverte, thème, disposition de l'accueil, écran de démarrage, vues
 * mémorisées). Source de vérité : le serveur (`/api/me/preferences`, déjà dans la réponse de `/me` : un appareil neuf retrouve tout
 * dès la connexion). Les changements s'appliquent TOUT DE SUITE à l'écran puis partent groupés (400 ms) ; en cas de panne ils restent
 * en attente et repartent seuls. Aucun droit n'en dépend : ce sont des préférences d'affichage, chaque route garde ses permissions.
 *
 * Reprise : un compte qui n'a encore rien enregistré reprend ce que cet appareil mémorisait (épinglés, mode découverte, thème),
 * une seule fois, puis ces anciennes clés sont effacées.
 */
@Injectable({ providedIn: 'root' })
export class PreferencesService {
  private readonly auth = inject(AuthService);
  private readonly http = inject(HttpClient);
  private pending: PrefsPatch = {};
  private timer: ReturnType<typeof setTimeout> | null = null;
  private sending = false;
  private readonly imported = new Set<number>();

  /** Réglages courants : relus depuis le compte à chaque changement de personne connectée, complétés par l'ancien stockage de l'appareil. */
  private readonly state = linkedSignal<number | undefined, UserPrefs>({
    source: () => this.auth.user()?.id,
    computation: (id) => {
      if (id === undefined) return {};
      const server = untracked(() => this.auth.user()?.preferences) ?? {};
      return { ...this.legacy(id, server), ...server };
    },
  });
  readonly prefs = this.state.asReadonly();

  /** L'application s'ouvre sur l'écran choisi une seule fois par session de navigateur (puis « Accueil » mène à l'accueil). */
  landingDone = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.cancelTimer());
    effect(() => {
      const user = this.auth.user();
      untracked(() => {
        if (!user) {
          this.pending = {};
          this.cancelTimer();
          this.landingDone = false;
          return;
        }
        this.adoptLegacy(user.id);
      });
    });
  }

  /** Applique un changement tout de suite, l'envoie bientôt. Sans personne connectée, ne fait rien (l'appareil garde son propre thème). */
  patch(change: PrefsPatch): void {
    if (!this.auth.user()) return;
    this.state.update((p) => applyPatch(p, change));
    this.pending = combinePatch(this.pending, change);
    this.schedule(SAVE_DELAY_MS);
  }

  /** Envoie tout de suite ce qui est en attente (écran « Mon compte », avant un rechargement). */
  async flush(): Promise<void> {
    this.cancelTimer();
    if (this.sending || !Object.keys(this.pending).length || !this.auth.user()) return;
    const body = this.pending;
    this.pending = {};
    this.sending = true;
    try {
      await firstValueFrom(this.http.put(`${environment.apiUrl}/me/preferences`, body));
    } catch (e) {
      const status = e instanceof HttpErrorResponse ? e.status : 0;
      if (status === 0 || status >= 500 || status === 429) {
        // Panne passagère : on garde le changement (le plus récent l'emporte) et on retentera.
        this.pending = combinePatch(body, this.pending);
        this.schedule(RETRY_DELAY_MS);
      } else {
        // Refus du serveur (réglage invalide, session perdue) : on abandonne ce changement et on reprend l'état du serveur.
        void this.reload();
      }
    } finally {
      this.sending = false;
    }
    if (Object.keys(this.pending).length && !this.timer) this.schedule(SAVE_DELAY_MS);
  }

  /** Vue mémorisée d'un écran (« parcours:scope »), ou undefined. */
  view(key: string): string | undefined {
    return this.state().views?.[key];
  }

  /** Mémorise (ou oublie, avec `null`) la vue d'un écran. */
  setView(key: string, value: string | null): void {
    if ((this.state().views?.[key] ?? null) === value) return;
    this.patch({ views: { [key]: value } });
  }

  /** Oublie toutes les vues mémorisées. */
  async forgetViews(): Promise<void> {
    await this.flush();
    this.state.update((p) => applyPatch(p, { views: Object.fromEntries(Object.keys(p.views ?? {}).map((k) => [k, null])) }));
    await firstValueFrom(this.http.delete(`${environment.apiUrl}/me/preferences`));
  }

  /** Retour aux valeurs par défaut du profil (tous les réglages du compte). */
  async resetAll(): Promise<void> {
    this.pending = {};
    this.cancelTimer();
    await firstValueFrom(this.http.delete(`${environment.apiUrl}/me/preferences`, { params: { all: 1 } }));
    this.state.set({});
  }

  private async reload(): Promise<void> {
    try {
      const r = await firstValueFrom(this.http.get<{ preferences: UserPrefs }>(`${environment.apiUrl}/me/preferences`));
      this.state.set(r.preferences ?? {});
    } catch {
      // Hors ligne : on garde l'état affiché.
    }
  }

  private schedule(ms: number): void {
    this.cancelTimer();
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private cancelTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Ce que cet appareil mémorisait avant « Mon espace » pour ce compte, pour les réglages que le serveur n'a pas encore. */
  private legacy(id: number, server: UserPrefs): UserPrefs {
    const out: UserPrefs = {};
    try {
      if (server.pins === undefined) {
        const parsed: unknown = JSON.parse(localStorage.getItem(`${LEGACY_PINS}.${id}`) ?? 'null');
        if (Array.isArray(parsed)) out.pins = parsed.filter((p): p is string => typeof p === 'string' && PATH.test(p) && p.length <= 80).slice(0, 8);
      }
      if (server.guide === undefined && localStorage.getItem(`${LEGACY_GUIDE}.${id}`) === 'off') out.guide = false;
      if (server.theme === undefined) {
        const t = localStorage.getItem(LEGACY_THEME);
        if (t === 'dark' || t === 'system') out.theme = t;
      }
    } catch {
      // Stockage indisponible ou abîmé : rien à reprendre.
    }
    return out;
  }

  /** Envoie une fois au serveur ce que `legacy()` a repris, puis efface les anciennes clés d'épinglés et de mode découverte. */
  private adoptLegacy(id: number): void {
    if (this.imported.has(id)) return;
    this.imported.add(id);
    this.state(); // fixe l'état d'abord (il reprend l'ancien stockage) : on efface les anciennes clés seulement ensuite
    const server = this.auth.user()?.preferences ?? {};
    const taken = this.legacy(id, server);
    if (!Object.keys(taken).length) {
      this.dropLegacy(id);
      return;
    }
    this.pending = combinePatch(this.pending, taken as PrefsPatch);
    this.schedule(SAVE_DELAY_MS);
    this.dropLegacy(id);
  }

  private dropLegacy(id: number): void {
    try {
      localStorage.removeItem(`${LEGACY_PINS}.${id}`);
      localStorage.removeItem(`${LEGACY_GUIDE}.${id}`);
    } catch {
      // Sans stockage, rien à effacer.
    }
  }
}
