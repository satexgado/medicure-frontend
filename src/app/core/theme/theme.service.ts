import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'medicure.theme.v1';
const META_COLORS = { light: '#0F6B5C', dark: '#101C29' } as const;

/**
 * Thème de l'application (clair par défaut). Le choix est mémorisé dans le navigateur ; `system` suit la préférence de l'appareil.
 * Pose `data-theme` sur <html> : tout l'écran (modales, portail, soignant) suit. Le script de `index.html` applique le même
 * choix avant le premier affichage pour éviter un flash. Le mur des urgences force `data-theme="dark"` sur son propre conteneur.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly media = this.doc.defaultView?.matchMedia?.('(prefers-color-scheme: dark)') ?? null;

  readonly choice = signal<ThemeChoice>(this.read());
  private readonly systemDark = signal(this.media?.matches ?? false);
  /** Thème effectivement affiché. */
  readonly effective = computed<'light' | 'dark'>(() => (this.choice() === 'system' ? (this.systemDark() ? 'dark' : 'light') : (this.choice() as 'light' | 'dark')));

  constructor() {
    this.media?.addEventListener?.('change', (e) => {
      this.systemDark.set(e.matches);
      this.apply();
    });
    this.apply();
  }

  set(choice: ThemeChoice): void {
    this.choice.set(choice);
    try {
      this.doc.defaultView?.localStorage.setItem(KEY, choice);
    } catch { /* stockage indisponible : le choix vaut pour cette session */ }
    this.apply();
  }

  /** Bascule clair ↔ sombre (bouton de l'en-tête). */
  toggle(): void {
    this.set(this.effective() === 'dark' ? 'light' : 'dark');
  }

  private read(): ThemeChoice {
    try {
      const v = this.doc.defaultView?.localStorage.getItem(KEY);
      return v === 'dark' || v === 'system' ? v : 'light';
    } catch {
      return 'light';
    }
  }

  private apply(): void {
    const theme = this.effective();
    const root = this.doc.documentElement;
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    this.doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[theme]);
  }
}
