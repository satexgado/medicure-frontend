import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { Place, Way, advanceTrail, APP_TITLE, backTarget, crumbsOf, describePlace, rememberRecent, showsBar, titleOf } from '../../core/navigation/wayfinding';
import { pathOnly } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from './nav-model.service';

/** Un clic de menu ou d'onglet reste « en attente » ce temps-là ; au-delà, c'est qu'il n'a mené nulle part. */
const MARK_MS = 2000;
/** Entrées d'historique dont on garde la pile (les plus récentes). */
const SNAPSHOTS_MAX = 60;

/**
 * Repérage dans l'application (coque du personnel) : suit chaque changement d'écran pour tenir
 * - la pile de ce que la personne a traversé (« Retour à… » = l'endroit d'où elle vient, avec ses paramètres : onglet, recherche),
 * - le fil d'Ariane de la page de détail ouverte,
 * - le titre de l'onglet du navigateur (« Dossier médical MED-000123 · Polyclinique Hèrè »),
 * - les endroits récents (« Reprendre » du saut rapide).
 * Les règles vivent dans `core/navigation/wayfinding.ts` ; ici seulement l'écoute du routeur et les signaux.
 * Mémoire de la session seulement (aucun stockage) : vidée au verrouillage et à la déconnexion, comme les patients récents.
 */
@Injectable({ providedIn: 'root' })
export class WayfindingService {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly model = inject(NavModel);
  private readonly titles = inject(Title);

  private readonly stack = signal<Place[]>([]);
  private pending: { way: Way; at: number } | null = null;
  /** Faux une fois la coque fermée (déconnexion) : plus rien n'est suivi jusqu'au prochain changement d'écran. */
  private active = true;
  private trigger: string = 'imperative';
  /** Entrée de l'historique du navigateur restaurée par Précédent/Suivant (numéro de navigation écrit par le routeur dans l'état de l'entrée). */
  private restored: number | null = null;
  /** Pile telle qu'elle était à chaque entrée de l'historique du navigateur : Précédent et Suivant retrouvent d'où l'on venait, pas seulement où l'on est. */
  private readonly snapshots = new Map<number, Place[]>();

  /** Endroits récents, du plus récent au plus ancien. */
  readonly recent = signal<Place[]>([]);
  /** L'endroit où la personne se trouve. */
  readonly current = computed(() => this.stack()[this.stack().length - 1] ?? null);

  /** La personne peut-elle ouvrir cette adresse (l'écran du menu lui est-il visible) ? Un lien vers un écran fermé n'est jamais proposé. */
  private readonly canOpen = (path: string): boolean => {
    const p = pathOnly(path);
    return p === '/' || this.model.visible().some((i) => i.path === p);
  };

  /** Ce qu'affiche la barre de repérage (null = pas de barre : écran de liste ouvert depuis le menu). */
  readonly bar = computed(() => {
    const place = this.current();
    if (!place || !showsBar(place)) return null;
    const stack = this.stack();
    // Le lien de l'écran remonte à lui tel qu'on l'a laissé (onglet, recherche) quand il est dans la pile.
    const crumbs = crumbsOf(place, this.canOpen).map((c) => (c.url ? { ...c, url: stack.find((p) => p.key === c.url)?.url ?? c.url } : c));
    return { crumbs, back: backTarget(stack, this.canOpen) };
  });

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) {
        this.trigger = e.navigationTrigger ?? 'imperative';
        this.restored = e.restoredState?.navigationId ?? null;
      } else if (e instanceof NavigationEnd) {
        this.active = true;
        this.arrived(e.urlAfterRedirects, e.id);
      }
    });
    // Un clic dans la barre latérale ou une barre d'onglets dit de quel genre de déplacement il s'agit (`data-way`).
    const onClick = (event: MouseEvent): void => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const link = (event.target as Element | null)?.closest?.('a[href]');
      const way = link?.closest('[data-way]')?.getAttribute('data-way');
      if (way === 'root' || way === 'peer') this.mark(way);
    };
    document.addEventListener('click', onClick, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('click', onClick, true));
    // Titre de l'onglet : jamais le nom d'une personne ; l'écran verrouillé ne laisse plus rien lire.
    effect(() => {
      const locked = this.auth.locked();
      const place = this.current();
      if (locked) this.titles.setTitle(APP_TITLE);
      else if (place) this.titles.setTitle(titleOf(place));
      // Déverrouillage : la pile a été vidée avec le verrouillage ; on retrouve au moins l'endroit affiché (son titre, son « Retour » de repli).
      else if (this.active && this.router.navigated) untracked(() => this.arrived(this.router.url, 0));
    });
    if (this.router.navigated) this.arrived(this.router.url, 0);
  }

  /** Annonce le genre du prochain déplacement (écrans qui naviguent par code : saut rapide, bouton « Retour »). */
  mark(way: Way): void {
    this.pending = { way, at: Date.now() };
  }

  /** Oublie tout (verrouillage, déconnexion, fermeture de la coque). */
  clear(): void {
    this.stack.set([]);
    this.recent.set([]);
    this.snapshots.clear();
    this.pending = null;
  }

  /** La coque se ferme : on oublie tout et l'onglet retrouve le titre de l'application. */
  leave(): void {
    this.clear();
    this.active = false;
    this.titles.setTitle(APP_TITLE);
  }

  /** Ouvre un endroit récent (« Reprendre ») : on remonte jusqu'à lui s'il est dans la pile. */
  resume(place: Place): void {
    this.mark('resume');
    void this.router.navigateByUrl(place.url);
  }

  private arrived(url: string, id: number): void {
    if (this.auth.locked()) return;
    const place = describePlace(url);
    const pending = this.pending;
    this.pending = null;
    const popped = this.trigger === 'popstate';
    const restored = popped && this.restored !== null ? this.snapshots.get(this.restored) : undefined;
    const way: Way = popped ? 'pop' : pending && Date.now() - pending.at < MARK_MS ? pending.way : 'push';
    this.trigger = 'imperative';
    // Précédent/Suivant : la pile de cette entrée de l'historique, telle qu'elle était (mise à jour de l'adresse vue), sinon les règles de `pop`.
    const next = restored && restored[restored.length - 1]?.key === place.key
      ? [...restored.slice(0, -1), { ...restored[restored.length - 1], url: place.url }]
      : advanceTrail(this.stack(), place, way);
    this.stack.set(next);
    this.recent.update((r) => rememberRecent(r, place));
    // Le routeur réécrit l'état de l'entrée avec le numéro de CETTE navigation : c'est lui que Précédent/Suivant rendront la fois suivante.
    if (popped && this.restored !== null) this.snapshots.delete(this.restored);
    this.snapshots.set(id, next);
    if (this.snapshots.size > SNAPSHOTS_MAX) this.snapshots.delete(this.snapshots.keys().next().value as number);
  }
}
