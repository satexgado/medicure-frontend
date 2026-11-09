import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Bandeau « Nouvelle version disponible » : la mise à jour se charge en arrière-plan et s'applique au rechargement, jamais au milieu d'une saisie. */
@Component({
  selector: 'app-update-banner',
  template: `
    @if (ready()) {
      <div class="upd" role="status">
        <span class="material-symbols-outlined" aria-hidden="true">system_update</span>
        <span>Une nouvelle version de l'application est disponible.</span>
        <button type="button" class="upd__btn" (click)="reload()">Recharger</button>
        <button type="button" class="upd__close" aria-label="Plus tard" (click)="ready.set(false)"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>
      </div>
    }
  `,
  styles: `
    .upd { position: fixed; left: 50%; bottom: 76px; transform: translateX(-50%); z-index: 90; display: flex; align-items: center; gap: 10px; max-width: 92vw; padding: 10px 14px; border-radius: 10px; background: #1a1f1d; color: #fff; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25); }
    .upd__btn { border: 0; border-radius: 6px; padding: 6px 12px; background: #7fd3a6; color: #0a2a20; font: inherit; font-weight: 700; cursor: pointer; }
    .upd__close { border: 0; background: transparent; color: inherit; cursor: pointer; display: inline-flex; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UpdateBannerComponent {
  protected readonly ready = signal(false);

  constructor() {
    const sw = inject(SwUpdate, { optional: true });
    if (!sw?.isEnabled) return;   // développement et tests : pas de service worker
    const sub = sw.versionUpdates.pipe(filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY')).subscribe(() => this.ready.set(true));
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  protected reload(): void {
    document.location.reload();
  }
}
