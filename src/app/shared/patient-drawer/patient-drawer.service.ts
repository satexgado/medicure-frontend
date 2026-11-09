import { Injectable, signal } from '@angular/core';

export interface DrawerTarget {
  code: string;
  /** Nom déjà connu de l'écran appelant : affiché le temps du chargement. */
  name?: string;
}

/** État du tiroir « fiche patient rapide » (monté dans la coque) : n'importe quel écran l'ouvre par `open(code)`. */
@Injectable({ providedIn: 'root' })
export class PatientDrawerService {
  readonly target = signal<DrawerTarget | null>(null);
  /** Élément qui a ouvert le tiroir : il récupère le focus à la fermeture. */
  private opener: HTMLElement | null = null;

  open(code: string, name?: string, opener?: HTMLElement | null): void {
    // Le nouvel ouvreur ne remplace pas celui d'origine quand on passe d'un patient à un autre sans fermer.
    if (this.target() === null) {
      this.opener = opener ?? (typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null));
    }
    this.target.set({ code, name });
  }

  close(): void {
    if (this.target() === null) return;
    this.target.set(null);
    const el = this.opener;
    this.opener = null;
    // Le focus revient là où la personne travaillait (si l'élément existe encore à l'écran).
    if (el && typeof document !== 'undefined' && document.contains(el)) el.focus();
  }

  /** Fermeture sans rendre le focus (verrouillage, déconnexion). */
  reset(): void {
    this.opener = null;
    this.target.set(null);
  }
}
