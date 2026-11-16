import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { FlowAction, flowAction } from './flow-actions';
import { FlowNext } from './flow.model';
import { FlowStore } from './flow.store';

export interface NextEntry extends FlowNext {
  action: FlowAction;
}

/** Délai avant de relire le parcours après une écriture (plusieurs appels d'un même geste = une seule relecture). */
export const NEXT_DEBOUNCE_MS = 800;

/** Un patient dans une station (clé de « Passer » et du suivi de l'étape en cours). */
const keyOf = (e: Pick<FlowNext, 'station' | 'patient_code'>): string => `${e.station}|${e.patient_code}`;

/**
 * « Suivant » : le prochain patient à MON poste, et le constat « étape terminée ».
 *
 * La file et son ordre viennent du serveur (`next` de `GET /api/flow`) ; l'écran visé vient de la table `flowAction`.
 * « Étape terminée » n'est signalée par AUCUN écran : elle est DÉDUITE — le patient dont l'écran d'action est ouvert a quitté sa station
 * (facture réglée, constantes prises, demande validée…). Rien ne navigue tout seul : la barre propose, la personne décide.
 */
@Injectable({ providedIn: 'root' })
export class NextUpService {
  private readonly store = inject(FlowStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly can = (p: Permission): boolean => this.auth.hasPermission(p);

  /** Patients passés (« Passer ») : mémoire de la session seulement, rien n'est écrit sur le serveur. */
  private readonly skipped = signal<ReadonlySet<string>>(new Set());
  /** Patient dont l'écran d'action est ouvert (reconnu à l'adresse). */
  private readonly watched = signal<{ key: string; name: string; url: string } | null>(null);
  private readonly _done = signal<{ name: string } | null>(null);
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** Le bouton « Suivant » existe (la personne agit à un poste), même quand personne n'attend. */
  readonly enabled = computed(() => this.store.canEnter() && !!this.store.board()?.next_on);
  /** File dans l'ordre du serveur, limitée aux patients dont on peut ouvrir l'écran d'action, sans ceux qu'on a passés. */
  readonly queue = computed<NextEntry[]>(() =>
    this.all().filter((e) => !this.skipped().has(keyOf(e)) && keyOf(e) !== this.watched()?.key),
  );
  readonly first = computed(() => this.queue()[0] ?? null);
  /** « Étape terminée » pour le patient de l'écran ouvert ; null sinon. */
  readonly done = this._done.asReadonly();

  private readonly all = computed<NextEntry[]>(() =>
    (this.store.board()?.next ?? []).flatMap((e) => {
      const action = flowAction(e.station, e, this.can);
      return action ? [{ ...e, action }] : [];
    }),
  );

  constructor() {
    this.router.events.subscribe((e) => {
      if (!(e instanceof NavigationEnd)) return;
      // Autre écran : l'ancien constat ne vaut plus.
      if (this.watched() && !this.matches(this.watched()!.url)) {
        this.watched.set(null);
        this._done.set(null);
      }
      this.watch();
    });
    // À chaque relecture du parcours : le patient suivi a-t-il quitté sa station ?
    effect(() => {
      const board = this.store.board();
      untracked(() => {
        const w = this.watched();
        if (board && w && !this._done()) {
          const [station, code] = w.key.split('|');
          const lane = board.lanes.find((l) => l.key === station);
          if (lane && !lane.chips.some((c) => c.patient_code === code)) this._done.set({ name: w.name });
        }
        this.watch();
      });
    });
    // Déconnexion ou verrouillage : rien ne reste en mémoire.
    effect(() => {
      if (!this.auth.user() || this.auth.locked()) untracked(() => this.reset());
    });
  }

  /** Ouvre l'écran d'action du patient. */
  go(entry: NextEntry): void {
    this._done.set(null);
    void this.router.navigate(entry.action.commands, { queryParams: entry.action.queryParams });
  }

  /** Passe ce patient pour cette session (il reste dans sa file pour les collègues, et revient à la reconnexion). */
  skip(entry: NextEntry): void {
    this.skipped.update((s) => new Set(s).add(keyOf(entry)));
  }

  dismiss(): void {
    this._done.set(null);
    this.watched.set(null);
  }

  /** Une écriture vient de réussir : relire le parcours (une fois, après un court délai). Appelé par l'intercepteur. */
  touch(): void {
    if (!this.enabled()) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.store.load();
    }, NEXT_DEBOUNCE_MS);
  }

  reset(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.skipped.set(new Set());
    this.watched.set(null);
    this._done.set(null);
  }

  /** L'adresse courante est-elle l'écran d'action d'un patient de ma file ? (seulement si l'adresse désigne le patient) */
  private watch(): void {
    if (this.watched()) return;
    for (const e of this.all()) {
      const url = this.identity(e.action);
      if (url && this.matches(url)) {
        this.watched.set({ key: keyOf(e), name: e.name, url });
        return;
      }
    }
  }

  /**
   * Ce qui, dans l'adresse d'une action, DÉSIGNE le patient : le chemin quand il porte son identifiant (`/infirmier/patient/MED-…` — l'onglet
   * peut changer après l'enregistrement, c'est toujours lui), sinon le chemin et ses paramètres (`/caisse/jour?facture=FAC-…`).
   * Un écran de liste sans paramètre ne désigne personne : null.
   */
  private identity(action: FlowAction): string | null {
    if (action.commands.length >= 2) return this.router.serializeUrl(this.router.createUrlTree(action.commands));
    return action.queryParams ? this.router.serializeUrl(this.router.createUrlTree(action.commands, { queryParams: action.queryParams })) : null;
  }

  /** Même chemin, et les paramètres attendus présents dans l'adresse courante (les autres paramètres n'y changent rien). */
  private matches(url: string): boolean {
    const target = this.router.parseUrl(url);
    const now = this.router.parseUrl(this.router.url);
    const path = (t: typeof target): string => t.root.children['primary']?.segments.map((s) => s.path).join('/') ?? '';
    return path(target) === path(now) && Object.entries(target.queryParams).every(([k, v]) => now.queryParams[k] === v);
  }
}
