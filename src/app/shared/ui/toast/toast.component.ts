import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast',
  template: `
    @if (toast.current(); as t) {
      <div class="toast" [class.toast--error]="t.kind === 'error'" role="status" aria-live="polite">
        <span class="material-symbols-outlined" aria-hidden="true">{{ t.kind === 'error' ? 'error' : 'check_circle' }}</span>
        <span>{{ t.message }}</span>
        @if (t.action; as action) {
          <button class="toast__action" type="button" (click)="act(action.run)">{{ action.label }}</button>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastComponent {
  protected readonly toast = inject(ToastService);

  protected act(run: () => void): void {
    this.toast.dismiss();
    run();
  }
}
