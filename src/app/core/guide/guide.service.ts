import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from '../services/auth.service';

/**
 * Mode découverte : bandeaux « Étape N », carte « Premiers pas », pastilles numérotées. Préférence PAR COMPTE sur cet appareil
 * (`localStorage medicure.guide.<id>`), activée tant qu'on ne l'a pas désactivée. Les « ? » d'aide restent visibles dans tous les cas.
 */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly auth = inject(AuthService);
  private readonly version = signal(0);
  private readonly key = computed(() => `medicure.guide.${this.auth.user()?.id ?? 'anon'}`);

  readonly enabled = computed(() => {
    this.version();
    try {
      return localStorage.getItem(this.key()) !== 'off';
    } catch {
      return true; // stockage indisponible (navigation privée) : le guide reste proposé
    }
  });

  set(on: boolean): void {
    try {
      localStorage.setItem(this.key(), on ? 'on' : 'off');
    } catch {
      // sans stockage, la préférence ne survit pas à la session : acceptable
    }
    this.version.update((v) => v + 1);
  }
}
