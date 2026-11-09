import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { ExpenseRow, ExpenseStatus } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';

const TONE: Record<ExpenseStatus, string> = { 'À payer': 'offline', 'Échéance proche': 'warning', Partiel: 'warning', 'En retard': 'danger', Payée: 'success' };

/** Factures fournisseurs à payer, du plus urgent au moins urgent. Un règlement peut être partiel mais ne dépasse jamais le reste dû. */
@Component({
  selector: 'app-acc-fournisseurs',
  imports: [ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">{{ open() }} facture(s) à régler · {{ fcfa(owed()) }}</span><h1 class="page__title">Fournisseurs</h1></div></div>
      <section class="panel panel--flush" role="table" aria-label="Factures fournisseurs">
        <div class="ac-row ac-row--sup ac-row--head" role="row"><span>Fournisseur</span><span>Facture</span><span class="ac-num">Reste dû</span><span>Échéance</span><span>Statut</span><span></span></div>
        @for (s of rows(); track s.id) {
          <div class="ac-row ac-row--sup" role="row">
            <span class="ac-cell"><strong>{{ s.supplier ?? s.label }}</strong><small class="adm-muted">{{ s.label }}</small></span>
            <span>{{ s.reference ?? s.code }}</span>
            <span class="ac-num"><strong>{{ fcfa(s.remaining) }}</strong>@if (s.paid > 0 && s.remaining > 0) { <small class="adm-muted"> sur {{ fcfa(s.amount) }}</small> }</span>
            <span [class.ac-late]="s.due_late">{{ s.due }}</span>
            <span><span class="status" [class]="'status status--' + tone[s.status]">{{ s.status }}</span></span>
            <span class="ac-actions">@if (s.remaining > 0 && canPay()) { <button type="button" class="btn btn--outline" (click)="start(s)">Enregistrer le paiement</button> }</span>
          </div>
        } @empty { <p class="bl-empty adm-muted">Aucune facture fournisseur à régler.</p> }
      </section>
    </div>
    @if (paying(); as p) {
      <app-confirm-modal [title]="'Paiement à ' + (p.supplier ?? p.label)" confirmLabel="Enregistrer le paiement" [busy]="!valid() || busy()" (confirmed)="pay()" (cancelled)="paying.set(null)">
        <span class="bl-stack">
          <span class="adm-muted">Reste dû : {{ fcfa(p.remaining) }}</span>
          <label class="adm-field"><span>Montant payé (FCFA)</span><input class="adm-input" inputmode="numeric" [value]="amount()" (input)="amount.set($any($event.target).value)" /></label>
          <span class="hp-field"><span>Mode de règlement</span><span class="chips">@for (m of modes(); track m) { <button type="button" class="chip chip--sm" [class.chip--on]="mode() === m" (click)="mode.set(m)">{{ m }}</button> }</span></span>
          <label class="adm-field"><span>Référence (facultatif)</span><input class="adm-input" placeholder="N° de virement, de chèque…" [value]="reference()" (input)="reference.set($any($event.target).value)" /></label>
        </span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FournisseursComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly tone = TONE;
  protected readonly modes = signal<string[]>([]);   // modes de règlement servis par le serveur
  protected readonly rows = signal<ExpenseRow[]>([]);
  protected readonly paying = signal<ExpenseRow | null>(null);
  protected readonly amount = signal('');
  protected readonly mode = signal('');
  protected readonly reference = signal('');
  protected readonly busy = signal(false);
  protected readonly canPay = computed(() => this.auth.hasPermission(Permission.ComptabiliteModifier));
  protected readonly open = computed(() => this.rows().filter((r) => r.remaining > 0).length);
  protected readonly owed = computed(() => this.rows().reduce((sum, r) => sum + r.remaining, 0));
  protected readonly valid = computed(() => {
    const p = this.paying();
    const n = toAmount(this.amount());
    return !!p && n > 0 && n <= p.remaining;
  });

  constructor() {
    this.load();
    this.api.exportOptions().subscribe((o) => this.modes.set(o.payment_modes));
  }

  private load(): void {
    this.api.suppliers().subscribe({ next: (r) => this.rows.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected start(s: ExpenseRow): void {
    this.paying.set(s);
    this.amount.set(String(s.remaining));
    this.mode.set(this.modes()[0] ?? '');
    this.reference.set('');
  }

  protected pay(): void {
    const p = this.paying();
    if (!p || !this.valid() || this.busy()) return;
    this.busy.set(true);
    const n = toAmount(this.amount());
    this.api.payExpense(p.id, n, this.mode(), this.reference()).subscribe({
      next: () => {
        this.busy.set(false);
        this.paying.set(null);
        this.toast.success(`Paiement de ${fcfa(n)} à ${p.supplier ?? p.label} enregistré (${this.mode().toLowerCase()}).`);
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
