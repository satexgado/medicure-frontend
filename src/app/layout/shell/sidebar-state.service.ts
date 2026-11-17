import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';
import { MAX_PINS } from '../../core/navigation/nav.config';
import { PreferencesService } from '../../core/preferences/preferences.service';

/** full ≥ 1100 px (déplié, repliable) · rail 720–1099 px (icônes, tiroir à la demande) · drawer < 720 px (tiroir, bouton menu). */
export type SidebarMode = 'full' | 'rail' | 'drawer';

export const DRAWER_QUERY = '(max-width: 719.98px)';
export const RAIL_QUERY = '(max-width: 1099.98px)';

const KEY = 'medicure.nav.v1';

interface Stored {
  collapsed: boolean;
  groups: Record<string, boolean>;
}

/** État de la barre latérale : largeur de l'écran, repli, tiroir, sections ouvertes (mémorisés sur l'appareil). */
@Injectable({ providedIn: 'root' })
export class SidebarState {
  private readonly router = inject(Router);
  private readonly prefs = inject(PreferencesService);
  private readonly small = signal(false);
  private readonly medium = signal(false);
  private opener: Element | null = null;

  readonly mode = computed<SidebarMode>(() => (this.small() ? 'drawer' : this.medium() ? 'rail' : 'full'));
  /** Préférence de repli (largeur ≥ 1100 px seulement). */
  readonly collapsedPref = signal(false);
  readonly drawerOpen = signal(false);
  /** Choix explicites de sections ouvertes (true) ou repliées (false) ; sans choix, seule la section de la page courante est ouverte. */
  readonly groups = signal<Record<string, boolean>>({});
  /** Adresses des écrans épinglés par la personne connectée (en tête de « Principal ») : réglage du compte, il la suit d'un appareil à l'autre. */
  readonly pins = computed(() => (this.prefs.prefs().pins ?? []).slice(0, MAX_PINS));

  /** Barre en icônes seules. */
  readonly compact = computed(() => {
    const mode = this.mode();
    return mode === 'rail' ? !this.drawerOpen() : mode === 'full' ? this.collapsedPref() : false;
  });
  /** Barre ouverte par-dessus la page (tiroir), avec voile. */
  readonly overlay = computed(() => this.mode() !== 'full' && this.drawerOpen());
  /** Barre sortie du flux : tiroir (fermé ou ouvert). */
  readonly floating = computed(() => this.mode() === 'drawer' || this.overlay());

  constructor() {
    this.restore();
    this.watch(DRAWER_QUERY, (matches) => this.small.set(matches));
    this.watch(RAIL_QUERY, (matches) => this.medium.set(matches));
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.closeDrawer());

    effect(() => {
      if (this.mode() === 'full' && this.drawerOpen()) this.drawerOpen.set(false);
    });
    effect(() => this.persist({ collapsed: this.collapsedPref(), groups: this.groups() }));
  }

  /** Replier / déplier ; en mode icônes ou mobile, ouvre / ferme le tiroir. */
  toggleCollapse(): void {
    if (this.mode() === 'full') this.collapsedPref.update((v) => !v);
    else this.drawerOpen() ? this.closeDrawer() : this.openDrawer();
  }

  openDrawer(): void {
    if (this.drawerOpen()) return;
    this.opener = typeof document === 'undefined' ? null : document.activeElement;
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    if (!this.drawerOpen()) return;
    this.drawerOpen.set(false);
    const opener = this.opener as HTMLElement | null;
    this.opener = null;
    if (opener && typeof opener.focus === 'function') queueMicrotask(() => opener.focus());
  }

  toggleGroup(id: string, currentlyOpen: boolean): void {
    this.groups.update((g) => ({ ...g, [id]: !currentlyOpen }));
  }

  isPinned(path: string): boolean {
    return this.pins().includes(path);
  }

  /** Épingle ou retire un écran ; faux si la limite est atteinte (rien n'est changé). */
  togglePin(path: string): boolean {
    const current = this.pins();
    if (current.includes(path)) this.savePins(current.filter((p) => p !== path));
    else if (current.length >= MAX_PINS) return false;
    else this.savePins([...current, path]);
    return true;
  }

  /** Décale un écran épinglé d'un rang (−1 vers la tête de « Principal », +1 vers la fin). */
  movePin(path: string, delta: -1 | 1): void {
    const current = [...this.pins()];
    const from = current.indexOf(path);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= current.length) return;
    [current[from], current[to]] = [current[to], current[from]];
    this.savePins(current);
  }

  private savePins(pins: string[]): void {
    this.prefs.patch({ pins });
  }

  private watch(query: string, apply: (matches: boolean) => void): void {
    if (typeof matchMedia !== 'function') return;
    const list = matchMedia(query);
    apply(list.matches);
    list.addEventListener?.('change', (e) => apply(e.matches));
  }

  private restore(): void {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const stored = JSON.parse(raw) as Partial<Stored>;
      this.collapsedPref.set(stored.collapsed === true);
      if (stored.groups && typeof stored.groups === 'object') this.groups.set(stored.groups);
    } catch {
      // Stockage indisponible ou illisible : on repart des valeurs par défaut.
    }
  }

  private persist(stored: Stored): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(stored));
    } catch {
      // Stockage indisponible (navigation privée…) : l'état reste valable pour cette page.
    }
  }
}
