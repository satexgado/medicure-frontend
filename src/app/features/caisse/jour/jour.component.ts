import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { dayLong, localToday } from '../../../core/utils/time.util';
import { CashApprovalComponent } from '../approval/approval.component';
import { CashInvoice, CashInvoiceRow, CashReceipt, PAYMENT_MODES, PaymentOutcome, STATUS_TONE } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { fcfa, toAmount } from '../data/cash.util';
import { CashReceiptComponent } from '../recu/recu.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { HelpTipComponent } from '../../../shared/ui/help-tip/help-tip.component';
import { MissingRightComponent } from '../../../shared/ui/missing-right/missing-right.component';
import { GuideService } from '../../../core/guide/guide.service';

const SEARCH_DELAY_MS = 300;

/** « À encaisser » : file des factures du jour, détail avec l'origine de chaque ligne, remise autorisée et paiement. */
@Component({
  selector: 'app-cash-jour',
  imports: [PatientLinkDirective, IconComponent, CashApprovalComponent, CashReceiptComponent, HelpTipComponent, MissingRightComponent],
  templateUrl: './jour.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashJourComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  protected readonly guide = inject(GuideService);

  /** Facture ouverte depuis une autre page (?facture=FAC-…). */
  readonly facture = input<string>();

  protected readonly fcfa = fcfa;
  protected readonly tone = STATUS_TONE;
  protected readonly modes = PAYMENT_MODES;
  protected readonly today = dayLong(localToday());

  protected readonly rows = signal<CashInvoiceRow[] | null>(null);
  protected readonly search = signal('');
  protected readonly picked = signal<string | null>(null);
  /** La file ouvre sur ce qui reste dû (le badge du menu compte la même chose) ; les factures déjà réglées se montrent à la demande. */
  protected readonly showPaid = signal(false);
  protected readonly paid = computed(() => (this.rows() ?? []).filter((r) => r.status === 'Payée').length);
  protected readonly queue = computed(() => (this.rows() === null ? null : this.rows()!.filter((r) => this.showPaid() || r.status !== 'Payée')));
  protected readonly invoice = signal<CashInvoice | null>(null);
  protected readonly failed = signal(false);

  protected readonly mode = signal('Espèces');
  protected readonly amount = signal('');
  protected readonly cash = signal('');
  protected readonly phone = signal('');
  protected readonly reference = signal('');
  protected readonly busy = signal(false);

  protected readonly discOpen = signal(false);
  protected readonly discPct = signal('10');
  protected readonly discApprover = signal<number | null>(null);
  protected readonly discPin = signal('');

  protected readonly receipt = signal<{ data: CashReceipt; paymentId: number } | null>(null);

  protected readonly locked = computed(() => this.api.day()?.locked ?? false);
  protected readonly canPay = computed(() => this.auth.hasPermission(Permission.CaisseCreer));
  protected readonly canDiscount = computed(() => this.auth.hasPermission(Permission.CaisseModifier));
  protected readonly kind = computed(() => PAYMENT_MODES.find((m) => m.label === this.mode())?.kind ?? 'cash');
  protected readonly due = computed(() => this.invoice()?.totals.due ?? 0);
  protected readonly amountValue = computed(() => (this.amount() === '' ? this.due() : toAmount(this.amount())));
  protected readonly change = computed(() => toAmount(this.cash()) - this.amountValue());
  protected readonly current = computed(() => this.picked() ?? this.facture() ?? this.rows()?.find((r) => r.status !== 'Payée')?.code ?? this.rows()?.[0]?.code ?? null);

  /** Bouton « Encaisser » : miroir des règles du serveur (qui reste seul juge). */
  protected readonly ready = computed(() => {
    const a = this.amountValue();
    if (this.locked() || this.busy() || this.invoice()?.pending_payment || a < 1 || a > this.due()) return false;
    switch (this.kind()) {
      case 'cash': return toAmount(this.cash()) >= a;
      case 'mobile': return this.phone().replace(/\D/g, '').length >= 8;
      default: return this.reference().trim().length >= 3;
    }
  });
  protected readonly discReady = computed(() => {
    const p = toAmount(this.discPct());
    return p >= 1 && p <= 50 && this.discApprover() !== null && this.discPin().length >= 4 && !this.busy();
  });
  protected readonly hint = computed(() => {
    const a = this.amountValue();
    if (this.due() === 0) return 'Facture soldée';
    if (a < 1 || a > this.due()) return `Montant entre 1 et ${fcfa(this.due())}`;
    return a < this.due() ? `Paiement partiel : reste ${fcfa(this.due() - a)} après ce paiement` : 'Solde la facture';
  });

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.loadQueue();
    effect(() => {
      const code = this.current();
      untracked(() => (code ? this.loadInvoice(code) : this.invoice.set(null)));
    });
  }

  protected onSearch(value: string): void {
    this.search.set(value);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.loadQueue(), SEARCH_DELAY_MS);
  }

  protected pick(code: string): void {
    this.picked.set(code);
  }

  private loadQueue(): void {
    this.api.queue(this.search().trim()).subscribe({
      next: (r) => {
        this.rows.set(r.invoices);
        this.api.day.set(r.day);
        this.failed.set(false);
        this.api.refreshCounts();
      },
      error: () => this.failed.set(true),
    });
  }

  private loadInvoice(code: string): void {
    this.api.invoice(code).subscribe({ next: (i) => this.show(i), error: (e) => this.toast.error(errorText(e)) });
  }

  /** Affiche une facture et prépare le formulaire de paiement (montant = reste dû, téléphone du patient). */
  private show(i: CashInvoice): void {
    this.invoice.set(i);
    this.amount.set(String(i.totals.due));
    this.cash.set('');
    this.reference.set('');
    this.phone.set(i.pending_payment?.phone ?? i.patient_phone);
    this.discOpen.set(false);
    this.discPin.set('');
  }

  protected pay(): void {
    const i = this.invoice();
    if (!i || !this.ready()) return;
    const body = { mode: this.mode(), amount: this.amountValue(), ...(this.kind() === 'cash' ? { cash_received: toAmount(this.cash()) } : {}),
      ...(this.kind() === 'mobile' ? { phone: this.phone() } : {}), ...(this.kind() === 'transfer' ? { reference: this.reference().trim() } : {}) };
    this.run(this.api.pay(i.code, body));
  }

  protected confirmPending(): void {
    const p = this.invoice()?.pending_payment;
    if (p) this.run(this.api.confirm(p.id));
  }

  protected abandonPending(): void {
    const p = this.invoice()?.pending_payment;
    if (p) this.run(this.api.abandon(p.id));
  }

  private run(call: ReturnType<CashService['pay']>): void {
    this.busy.set(true);
    call.subscribe({
      next: (o: PaymentOutcome) => {
        this.busy.set(false);
        if (o.invoice) this.show(o.invoice);
        if (o.receipt) this.receipt.set({ data: o.receipt, paymentId: o.payment.id });
        else if (o.payment.status === 'En attente') this.toast.success(`Demande ${o.payment.mode} envoyée : en attente de confirmation du patient.`);
        else if (o.payment.status === 'Abandonnée') this.toast.success('Demande abandonnée.');
        this.loadQueue();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected applyDiscount(): void {
    const i = this.invoice();
    const approver = this.discApprover();
    if (!i || approver === null || !this.discReady()) return;
    this.busy.set(true);
    this.api.discount(i.code, { percent: toAmount(this.discPct()), approver_id: approver, pin: this.discPin() }).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.show(updated);
        this.toast.success(`Remise de ${updated.discount.percent} % autorisée par ${updated.discount.by} (tracée).`);
        this.loadQueue();
      },
      error: (e) => {
        this.busy.set(false);
        this.discPin.set('');
        this.toast.error(errorText(e));
      },
    });
  }
}
