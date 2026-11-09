import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { openBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { CashReceipt } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { fcfa } from '../data/cash.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Reçu thermique 80 mm : aperçu et impression (PDF de 80 mm de large). Le reste dû est celui du moment de l'encaissement. */
@Component({
  imports: [IconComponent],
  selector: 'app-cash-receipt',
  template: `
    <div class="modal-backdrop cash-receipt-backdrop" (click)="closed.emit()">
      <div class="cash-receipt-wrap" (click)="$event.stopPropagation()">
        <div class="cash-receipt" role="dialog" aria-modal="true" [attr.aria-label]="'Reçu ' + receipt().id">
          <span class="cash-receipt__c cash-receipt__b">{{ receipt().clinic.name }}</span>
          <span class="cash-receipt__c">{{ receipt().clinic.line }}</span>
          <span class="cash-receipt__c">--------------------------------</span>
          <span>{{ receipt().kind === 'reversal' ? 'Annulation' : 'Reçu' }} : {{ receipt().id }}</span>
          <span>Date : {{ receipt().date }} {{ receipt().time }}</span>
          <span>Patient : {{ receipt().patient }}</span>
          <span>Facture : {{ receipt().invoice ?? '—' }}</span>
          <span>--------------------------------</span>
          @for (l of receipt().lines; track l.label) {
            <div class="cash-receipt__row"><span class="cash-receipt__ell">{{ l.label }}</span><span>{{ fcfa(l.patient_part) }}</span></div>
          }
          <span>--------------------------------</span>
          <div class="cash-receipt__row cash-receipt__b"><span>{{ receipt().kind === 'reversal' ? 'REMBOURSÉ' : 'PAYÉ' }}</span><span>{{ fcfa(abs(receipt().amount)) }}</span></div>
          <div class="cash-receipt__row"><span>Mode</span><span>{{ receipt().mode }}</span></div>
          <div class="cash-receipt__row"><span>Reste dû</span><span>{{ fcfa(receipt().due) }}</span></div>
          <span>--------------------------------</span>
          <span class="cash-receipt__c">Caisse : {{ receipt().cashier }}</span>
        </div>
        <div class="cash-receipt-actions">
          <button type="button" class="btn btn--primary btn--lg" [disabled]="busy()" (click)="print()">
            <mc-icon name="print" aria-hidden="true"></mc-icon>Imprimer (80 mm)
          </button>
          <button type="button" class="btn btn--lg cash-receipt-close" (click)="closed.emit()">Fermer</button>
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashReceiptComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);

  readonly receipt = input.required<CashReceipt>();
  readonly paymentId = input.required<number>();
  readonly closed = output<void>();

  protected readonly busy = signal(false);
  protected readonly fcfa = fcfa;

  protected abs(n: number): number {
    return Math.abs(n);
  }

  protected print(): void {
    this.busy.set(true);
    this.api.receiptPdf(this.paymentId()).subscribe({
      next: (blob) => {
        this.busy.set(false);
        openBlob(blob);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
