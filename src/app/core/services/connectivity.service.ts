import { Injectable, computed, isDevMode, signal } from '@angular/core';

/**
 * État de la connexion : le vrai réseau du navigateur, plus (en développement seulement) une bascule
 * « simuler le réseau » pour démontrer le mode hors ligne (maquette Infirmier : « Touchez pour simuler le réseau »).
 */
@Injectable({ providedIn: 'root' })
export class ConnectivityService {
  private readonly browserOnline = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  private readonly simulatedOffline = signal(false);

  readonly online = computed(() => this.browserOnline() && !this.simulatedOffline());
  /** La bascule de simulation n'existe qu'en développement. */
  readonly canSimulate = isDevMode();

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => this.browserOnline.set(true));
    window.addEventListener('offline', () => this.browserOnline.set(false));
  }

  toggleSimulation(): void {
    if (this.canSimulate) this.simulatedOffline.update((v) => !v);
  }

  /** Une requête qui n'atteint pas le serveur (statut 0) signale une coupure que le navigateur n'a pas vue. */
  markUnreachable(): void {
    this.browserOnline.set(false);
  }

  markReachable(): void {
    if (typeof navigator !== 'undefined') this.browserOnline.set(navigator.onLine);
  }
}
