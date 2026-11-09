import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter } from 'rxjs';
import { IconComponent } from '../icon/icon.component';

/** Bandeau « Nouvelle version disponible » : la mise à jour se charge en arrière-plan et s'applique au rechargement, jamais au milieu d'une saisie. */
@Component({
  imports: [IconComponent],
  selector: 'app-update-banner',
  template: `
    @if (ready()) {
      <div class="upd" role="status">
        <mc-icon name="system_update" aria-hidden="true"></mc-icon>
        <span>Une nouvelle version de l'application est disponible.</span>
        <button type="button" class="upd__btn" (click)="reload()">Recharger</button>
        <button type="button" class="upd__close" aria-label="Plus tard" (click)="ready.set(false)"><mc-icon name="close" aria-hidden="true"></mc-icon></button>
      </div>
    }
  `,
  styles: `
    .upd { position: fixed; left: 50%; bottom: 76px; transform: translateX(-50%); z-index: var(--z-toast); display: flex; align-items: center; gap: var(--space-3); max-width: 92vw; padding: var(--space-3) var(--space-4); border: 1px solid var(--color-border); border-left: 4px solid var(--color-accent); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-text-primary); font-size: var(--text-sm); box-shadow: var(--shadow-toast); }
    .upd__btn { border: 0; border-radius: var(--radius-md); padding: 6px 12px; background: var(--color-accent); color: var(--color-on-accent); font: inherit; font-size: var(--text-sm); font-weight: var(--font-weight-semibold); cursor: pointer; }
    .upd__btn:hover { background: var(--color-accent-hover); }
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
