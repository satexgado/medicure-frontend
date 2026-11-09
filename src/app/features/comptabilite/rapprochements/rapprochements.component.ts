import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { fcfa, signed, toAmount } from '../../caisse/data/cash.util';
import { AccountCode, Reconciliation } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';
import { currentMonth, shiftMonth } from '../synthese/synthese.component';

const TABS: { code: AccountCode; label: string }[] = [
  { code: 'caisse', label: 'Caisse (clôtures)' },
  { code: 'banque', label: 'Banque' },
  { code: 'mobile_money', label: 'Mobile money' },
];

/** Rapprochements : opérations de Medicure face au relevé (caisse = clôtures, banque et mobile money = relevé CSV importé). Tout écart se justifie ; un dépôt ou un retrait se saisit comme transfert. */
@Component({
  selector: 'app-acc-rapprochements',
  imports: [ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">{{ data()?.period?.label }} · solde {{ data()?.balance === null ? '—' : fcfa(data()?.balance ?? 0) }}</span><h1 class="page__title">Rapprochements</h1></div>
        <div class="ac-nav" role="group" aria-label="Mois">
          <button type="button" class="btn btn--ghost" aria-label="Mois précédent" (click)="shift(-1)"><span class="material-symbols-outlined" aria-hidden="true">chevron_left</span></button>
          <button type="button" class="btn btn--ghost" (click)="period.set(now)">Ce mois</button>
          <button type="button" class="btn btn--ghost" aria-label="Mois suivant" [disabled]="period() >= now" (click)="shift(1)"><span class="material-symbols-outlined" aria-hidden="true">chevron_right</span></button>
        </div>
      </div>
      <div class="ac-tabs">
        <div class="chips" role="tablist" aria-label="Compte">@for (t of tabs; track t.code) { <button type="button" role="tab" class="chip" [class.chip--on]="account() === t.code" [attr.aria-selected]="account() === t.code" (click)="account.set(t.code)">{{ t.label }}</button> }</div>
        <span class="ac-grow"></span>
        @if (account() !== 'caisse' && canCreate()) {
          <input #file type="file" accept=".csv,text/csv,text/plain" class="ac-file" aria-label="Importer un relevé" (change)="importFile($any($event.target))" />
          <button type="button" class="btn btn--outline" (click)="file.click()"><span class="material-symbols-outlined" aria-hidden="true">upload_file</span>Importer un relevé</button>
        }
        @if (canCreate()) { <button type="button" class="btn btn--outline" (click)="openTransfer()"><span class="material-symbols-outlined" aria-hidden="true">swap_horiz</span>Enregistrer un transfert</button> }
      </div>

      @if (data(); as d) {
        @if (d.summary.to_justify > 0) { <div class="bl-note bl-note--warn" role="status"><span class="material-symbols-outlined" aria-hidden="true">rule</span>{{ d.summary.to_justify }} écart(s) à justifier sur {{ d.summary.lines }} ligne(s).</div> }
        <section class="panel panel--flush" role="table" aria-label="Rapprochement">
          <div class="ac-row ac-row--rec ac-row--head" role="row"><span>Date</span><span>Opération</span><span class="ac-num">Medicure</span><span class="ac-num">Relevé</span><span class="ac-num">Écart</span><span>Justification</span></div>
          @for (r of d.rows; track r.key) {
            <div class="ac-row ac-row--rec" [class.ac-row--warn]="!r.settled" role="row">
              <span>{{ r.date.slice(8, 10) }}/{{ r.date.slice(5, 7) }}</span><span>{{ r.label }}</span>
              <span class="ac-num">{{ r.medicure === null ? '—' : fcfa(r.medicure) }}</span><span class="ac-num">{{ r.statement === null ? '—' : fcfa(r.statement) }}</span>
              <span class="ac-num" [class.ac-late]="r.gap !== 0">{{ r.gap === 0 ? '0' : signed(r.gap) }}</span>
              @if (r.gap === 0) { <span class="ac-ok"><span class="material-symbols-outlined" aria-hidden="true">check</span>Rapproché</span> }
              @else if (r.note) { <span class="ac-ok"><span class="material-symbols-outlined" aria-hidden="true">check</span>{{ r.note }}</span> }
              @else if (r.editable && canEdit()) { <input class="adm-input" placeholder="À justifier" aria-label="Justification de l'écart" (keydown.enter)="justify(r.key, $any($event.target).value)" (blur)="justify(r.key, $any($event.target).value)" /> }
              @else { <span class="adm-muted">{{ r.editable ? 'À justifier' : 'Justifiée à la clôture de la caisse' }}</span> }
            </div>
          } @empty { <p class="bl-empty adm-muted">Aucune opération sur la période.@if (account() !== 'caisse') { Importez un relevé CSV (date, libellé, montant). }</p> }
        </section>
        @if (d.statements.length || d.transfers.length) {
          <div class="ac-two">
            <section class="panel bl-stack" aria-label="Relevés importés"><strong class="bl-h2">Relevés importés</strong>
              @for (s of d.statements; track $index) { <span>{{ s.file }} · {{ s.lines }} ligne(s) · {{ s.at }}</span> } @empty { <span class="adm-muted">Aucun.</span> }</section>
            <section class="panel bl-stack" aria-label="Transferts récents"><strong class="bl-h2">Transferts récents</strong>
              @for (t of d.transfers; track $index) { <span>{{ t.date }} · {{ t.from }} → {{ t.to }} · {{ fcfa(t.amount) }}</span> } @empty { <span class="adm-muted">Aucun.</span> }</section>
          </div>
        }
      }
    </div>

    @if (transfer(); as t) {
      <app-confirm-modal title="Enregistrer un transfert" confirmLabel="Enregistrer" [busy]="!transferOk() || busy()" (confirmed)="saveTransfer()" (cancelled)="transfer.set(null)">
        <span class="bl-stack">
          <span class="hp-field"><span>De</span><span class="chips">@for (a of tabs; track a.code) { <button type="button" class="chip chip--sm" [class.chip--on]="t.from === a.code" (click)="editTransfer({ from: a.code })">{{ accountLabel(a.code) }}</button> }</span></span>
          <span class="hp-field"><span>Vers</span><span class="chips">@for (a of tabs; track a.code) { <button type="button" class="chip chip--sm" [class.chip--on]="t.to === a.code" (click)="editTransfer({ to: a.code })">{{ accountLabel(a.code) }}</button> }</span></span>
          <label class="adm-field"><span>Montant (FCFA)</span><input class="adm-input" inputmode="numeric" [value]="t.amount" (input)="editTransfer({ amount: $any($event.target).value })" /></label>
          <label class="adm-field"><span>Libellé</span><input class="adm-input" placeholder="Ex. Dépôt espèces caisse" [value]="t.label" (input)="editTransfer({ label: $any($event.target).value })" /></label>
        </span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RapprochementsComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly signed = signed;
  protected readonly tabs = TABS;
  protected readonly now = currentMonth();
  protected readonly account = signal<AccountCode>('caisse');
  protected readonly period = signal(currentMonth());
  protected readonly data = signal<Reconciliation | null>(null);
  protected readonly busy = signal(false);
  protected readonly transfer = signal<{ from: AccountCode; to: AccountCode; amount: string; label: string } | null>(null);
  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.ComptabiliteCreer));
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.ComptabiliteModifier));
  protected readonly transferOk = computed(() => {
    const t = this.transfer();
    return !!t && t.from !== t.to && toAmount(t.amount) > 0;
  });

  private justified = false;

  constructor() {
    effect(() => {
      this.load(this.account(), this.period());
    });
  }

  private load(account: AccountCode, period: string): void {
    this.api.reconciliation(account, period).subscribe({ next: (d) => this.data.set(d), error: (e) => this.toast.error(errorText(e)) });
  }

  protected accountLabel(code: AccountCode): string {
    return this.data()?.accounts?.[code] ?? code;
  }

  protected shift(delta: number): void {
    this.period.set(shiftMonth(this.period(), delta));
  }

  protected justify(key: string, text: string): void {
    if (text.trim().length < 3 || this.justified) return;
    this.justified = true;
    this.api.justify(this.account() as AccountCode, this.period(), key, text).subscribe({
      next: (d) => {
        this.justified = false;
        this.data.set(d);
        this.toast.success('Écart justifié.');
      },
      error: (e) => {
        this.justified = false;
        this.toast.error(errorText(e));
      },
    });
  }

  protected importFile(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy.set(true);
    this.api.importStatement(this.account(), file).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(r.message);
        this.load(this.account(), this.period());
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected openTransfer(): void {
    this.transfer.set({ from: 'caisse', to: 'banque', amount: '', label: '' });
  }

  protected editTransfer(patch: Partial<{ from: AccountCode; to: AccountCode; amount: string; label: string }>): void {
    this.transfer.update((t) => (t ? { ...t, ...patch } : t));
  }

  protected saveTransfer(): void {
    const t = this.transfer();
    if (!t || !this.transferOk()) return;
    this.busy.set(true);
    this.api.transfer(t.from, t.to, toAmount(t.amount), t.label).subscribe({
      next: () => {
        this.busy.set(false);
        this.transfer.set(null);
        this.toast.success('Transfert enregistré.');
        this.load(this.account(), this.period());
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
