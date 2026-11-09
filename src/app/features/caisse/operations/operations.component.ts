import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { CashApprovalComponent } from '../approval/approval.component';
import { CashOperation, CashReceipt } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { fcfa } from '../data/cash.util';
import { CashReceiptComponent } from '../recu/recu.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Opérations du jour : reçus, confirmation des paiements mobile, annulation par opération inverse (l'original reste visible). */
@Component({
  selector: 'app-cash-operations',
  imports: [PatientLinkDirective, CashApprovalComponent, CashReceiptComponent],
  templateUrl: './operations.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashOperationsComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly ops = signal<CashOperation[] | null>(null);
  protected readonly reasons = signal<string[]>([]);
  protected readonly receipt = signal<{ data: CashReceipt; paymentId: number } | null>(null);
  protected readonly canCancel = computed(() => this.auth.hasPermission(Permission.CaisseModifier));
  protected readonly canConfirm = computed(() => this.auth.hasPermission(Permission.CaisseCreer));

  protected readonly cancelling = signal<CashOperation | null>(null);
  protected readonly reason = signal<string | null>(null);
  protected readonly approver = signal<number | null>(null);
  protected readonly pin = signal('');
  protected readonly busy = signal(false);
  protected readonly ready = computed(() => !!this.reason() && this.approver() !== null && this.pin().length >= 4 && !this.busy());

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.operations().subscribe({
      next: (r) => {
        this.ops.set(r.operations);
        this.reasons.set(r.cancel_reasons);
        this.api.day.set(r.day);
      },
      error: () => this.ops.set([]),
    });
  }

  protected openReceipt(o: CashOperation): void {
    this.api.receipt(o.id).subscribe({ next: (r) => this.receipt.set({ data: r, paymentId: o.id }), error: (e) => this.toast.error(errorText(e)) });
  }

  protected askCancel(o: CashOperation): void {
    this.reason.set(null);
    this.pin.set('');
    this.cancelling.set(o);
  }

  protected confirmCancel(): void {
    const o = this.cancelling();
    const reason = this.reason();
    const approver = this.approver();
    if (!o || !reason || approver === null || !this.ready()) return;
    this.busy.set(true);
    this.api.cancel(o.id, { reason, approver_id: approver, pin: this.pin() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.cancelling.set(null);
        this.toast.success("Opération inverse créée. L'original reste visible.");
        this.load();
        this.api.refreshCounts();
      },
      error: (e) => {
        this.busy.set(false);
        this.pin.set('');
        this.toast.error(errorText(e));
      },
    });
  }

  protected confirmMobile(o: CashOperation): void {
    this.api.confirm(o.id).subscribe({
      next: (out) => {
        this.toast.success('Paiement confirmé et encaissé.');
        if (out.receipt) this.receipt.set({ data: out.receipt, paymentId: o.id });
        this.load();
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected tone(o: CashOperation): string {
    return o.status === 'Annulée' || o.status === 'Abandonnée' ? 'neutral' : o.kind === 'reversal' ? 'danger' : o.status === 'En attente' ? 'info' : 'success';
  }

  protected abs(n: number): number {
    return Math.abs(n);
  }
}
