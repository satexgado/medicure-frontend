import { ChangeDetectionStrategy, Component, inject, input, model, signal } from '@angular/core';
import { Approver } from '../data/cash.model';
import { CashService } from '../data/cash.service';

/** Autorisation nominative d'un responsable (remise, remboursement) : son nom et son propre code de signature. */
@Component({
  selector: 'app-cash-approval',
  template: `
    <label class="cash-field">
      <span class="cash-field__label cash-field__label--warn">Autorisation requise : responsable</span>
      <select class="cash-input" aria-label="Responsable" [value]="approver() ?? ''" (change)="approver.set(+$any($event.target).value || null)">
        <option value="">Choisir…</option>
        @for (a of approvers(); track a.id) { <option [value]="a.id">{{ a.name }}</option> }
      </select>
    </label>
    <label class="cash-field">
      <span class="cash-field__label cash-field__label--warn">Code de signature du responsable</span>
      <input class="cash-input cash-input--warn" type="password" inputmode="numeric" autocomplete="off" aria-label="Code du responsable"
             [value]="pin()" (input)="setPin($any($event.target).value)" />
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashApprovalComponent {
  private readonly api = inject(CashService);

  readonly kind = input.required<'discount' | 'refund'>();
  readonly approver = model<number | null>(null);
  readonly pin = model('');

  protected readonly approvers = signal<Approver[]>([]);

  protected setPin(value: string): void {
    this.pin.set(value.replace(/\D/g, '').slice(0, 8));
  }

  constructor() {
    queueMicrotask(() => this.api.approvers(this.kind()).subscribe({ next: (l) => this.approvers.set(l), error: () => this.approvers.set([]) }));
  }
}
