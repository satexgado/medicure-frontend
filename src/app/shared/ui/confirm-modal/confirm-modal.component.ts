import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Modale de confirmation (maquette : 500 px, « Retour » / action principale). */
@Component({
  selector: 'app-confirm-modal',
  template: `
    <div class="modal-backdrop" (click)="cancelled.emit()">
      <div class="modal" role="dialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <div class="modal__body">
          <span class="modal__title">{{ title() }}</span>
          <span><ng-content /></span>
        </div>
        <div class="modal__actions">
          <button class="btn btn--ghost" type="button" (click)="cancelled.emit()">{{ cancelLabel() }}</button>
          <button class="btn btn--primary" type="button" [disabled]="busy()" (click)="confirmed.emit()">{{ confirmLabel() }}</button>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmModalComponent {
  readonly title = input.required<string>();
  readonly confirmLabel = input('Confirmer');
  readonly cancelLabel = input('Retour');
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
