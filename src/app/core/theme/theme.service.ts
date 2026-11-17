import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { PreferencesService } from '../preferences/preferences.service';

export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'medicure.theme.v1';
const META_COLORS = { light: '#0F6B5C', dark: '#101C29' } as const;

/**
 * Thème de l'application (clair par défaut). Le choix suit le COMPTE (« Mon espace », côté serveur) et reste copié dans le navigateur
 * (le script de `index.html` l'applique avant le premier affichage, y compris sur la page de connexion) ; `system` suit la préférence de l'appareil.
 * Pose `data-theme` sur <html> : tout l'écran (modales, portail, soignant) suit. Le script de `index.html` applique le même
 * choix avant le premier affichage pour éviter un flash. Le mur des urgences force `data-theme="dark"` sur son propre conteneur.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly prefs = inject(PreferencesService);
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
    // Le thème enregistré sur le compte l'emporte : un autre appareil (ou un nouveau poste) s'aligne à la connexion.
    effect(() => {
      const saved = this.prefs.prefs().theme;
      if (saved && saved !== untracked(() => this.choice())) this.adopt(saved);
    });
  }

  set(choice: ThemeChoice): void {
    this.adopt(choice);
    this.prefs.patch({ theme: choice });
  }

  /** Bascule clair ↔ sombre (bouton de l'en-tête). */
  toggle(): void {
    this.set(this.effective() === 'dark' ? 'light' : 'dark');
  }

  private adopt(choice: ThemeChoice): void {
    this.choice.set(choice);
    try {
      this.doc.defaultView?.localStorage.setItem(KEY, choice);
    } catch { /* stockage indisponible : le choix vaut pour cette session */ }
    this.apply();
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
