import { Injectable, computed, inject } from '@angular/core';
import { PreferencesService } from '../preferences/preferences.service';

/**
 * Mode découverte : bandeaux « Étape N », carte « Votre première journée » (ex-« Premiers pas »), pastilles numérotées. Préférence PAR COMPTE, enregistrée sur le serveur
 * (« Mon espace » : elle suit la personne d'un appareil à l'autre), activée tant qu'on ne l'a pas désactivée. Les « ? » d'aide restent
 * visibles dans tous les cas.
 */
@Injectable({ providedIn: 'root' })
export class GuideService {
  private readonly prefs = inject(PreferencesService);

  readonly enabled = computed(() => this.prefs.prefs().guide !== false);

  set(on: boolean): void {
    this.prefs.patch({ guide: on });
  }
}
