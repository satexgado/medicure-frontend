import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { PreferencesService } from '../preferences/preferences.service';

/** Confort d'affichage : « standard » est l'état de base ; « compact » (dense, souris seulement) et « large » (gants, tablette) changent l'échelle de toute l'interface. */
export type Density = 'compact' | 'standard' | 'large';

export const DENSITY_CHOICES: { value: Density; label: string; hint: string }[] = [
  { value: 'compact', label: 'Dense', hint: 'Plus de lignes à l’écran (souris)' },
  { value: 'standard', label: 'Normal', hint: 'Réglage de base' },
  { value: 'large', label: 'Grand', hint: 'Texte et boutons agrandis (gants, tablette, grande lumière)' },
];

/** Choix mémorisé par CET appareil (remplace celui du compte), et copie du réglage effectif lue avant le premier affichage par `index.html`. */
const DEVICE_KEY = 'medicure.density.device.v1';
const CACHE_KEY = 'medicure.density.v1';

function valid(v: unknown): v is Density {
  return v === 'compact' || v === 'standard' || v === 'large';
}

/**
 * Confort d'affichage, par PERSONNE (réglage du compte, il la suit d'un poste à l'autre) et par APPAREIL (une tablette de salle reste
 * en « Grand » quel que soit le compte qui s'y connecte). Réglage effectif = choix de l'appareil, sinon choix du compte, sinon « Normal ».
 * Pose `data-density` sur <html> : les jetons de `public/density.css` changent alors de valeur, partout (y compris portail et soignant,
 * grâce au script de `index.html`). Rien ici ne touche aux droits : c'est un réglage d'affichage.
 */
@Injectable({ providedIn: 'root' })
export class DensityService {
  private readonly doc = inject(DOCUMENT);
  private readonly prefs = inject(PreferencesService);
  private readonly auth = inject(AuthService);

  /** Choix propre à cet appareil (null = suivre le compte). */
  readonly device = signal<Density | null>(this.readDevice());
  /** Choix enregistré sur le compte (null = aucun : « Normal »). */
  readonly account = computed<Density | null>(() => {
    const v = this.prefs.prefs().density;
    return valid(v) ? v : null;
  });
  /** Réglage réellement affiché. */
  readonly effective = computed<Density>(() => this.device() ?? this.account() ?? 'standard');
  /** « Dense » n'agit qu'avec un pointeur précis : sur un écran tactile le réglage est ignoré (la cible de 44 px prime). */
  readonly compactUsable = this.doc.defaultView?.matchMedia?.('(pointer: fine)')?.matches ?? true;

  constructor() {
    effect(() => {
      const value = this.effective();
      this.apply(value);
      // Mémorisé pour le prochain démarrage (avant même la connexion) ; déconnecté, on garde la dernière valeur connue.
      if (this.auth.user() || this.device()) this.cache(value);
    });
  }

  /** Réglage du COMPTE (suit la personne). `standard` = retirer le réglage. */
  setAccount(value: Density): void {
    this.prefs.patch({ density: value === 'standard' ? null : value });
  }

  /** Réglage de CET APPAREIL ; `null` = suivre le compte. */
  setDevice(value: Density | null): void {
    this.device.set(value);
    try {
      const store = this.doc.defaultView?.localStorage;
      if (value) store?.setItem(DEVICE_KEY, value);
      else store?.removeItem(DEVICE_KEY);
    } catch { /* stockage indisponible : le choix vaut pour cette session */ }
  }

  private apply(value: Density): void {
    const root = this.doc.documentElement;
    if (value === 'standard') {
      root.removeAttribute('data-density');
      return;
    }
    root.setAttribute('data-density', value);
    // La feuille des échelles n'est chargée qu'au premier réglage autre que « Normal » (déjà posée par index.html au démarrage).
    if (!this.doc.getElementById('density-css')) {
      const link = this.doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'density.css';
      link.id = 'density-css';
      this.doc.head.appendChild(link);
    }
  }

  private cache(value: Density): void {
    try {
      this.doc.defaultView?.localStorage.setItem(CACHE_KEY, value);
    } catch { /* idem */ }
  }

  private readDevice(): Density | null {
    try {
      const v = this.doc.defaultView?.localStorage.getItem(DEVICE_KEY);
      return valid(v) ? v : null;
    } catch {
      return null;
    }
  }
}
