import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { fcfa } from '../../caisse/data/cash.util';
import { ClaimBatchView, ClaimsOverview } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';
import { currentMonth } from '../synthese/synthese.component';

/** Tiers payants : à adresser, envoyé, rejets, encaissé par organisme ; bordereau du mois ; règlement d'un bordereau (lignes rejetées avec motif) ; rejets à corriger. */
@Component({
  selector: 'app-acc-tiers-payants',
  imports: [ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">Créances des organismes</span><h1 class="page__title">Tiers payants</h1></div>
        @if (data(); as d) {
          <div class="hp-field"><span class="adm-muted">Bordereau jusqu'à fin de</span>
            <div class="chips">@for (p of d.periods; track p.code) { @if (!p.code.includes('T')) { <button type="button" class="chip chip--sm" [class.chip--on]="period() === p.code" (click)="period.set(p.code)">{{ p.label }}</button> } }</div></div>
        }
      </div>
      @if (data(); as d) {
        <div class="ac-orgs">
          @for (o of d.organisms; track o.id) {
            <section class="panel bl-stack" [attr.aria-label]="o.name">
              <div class="ac-org__head"><strong>{{ o.name }}</strong><span class="adm-muted">{{ o.type }} · {{ o.rate }} %</span></div>
              <div class="ac-line"><span class="adm-muted">À adresser</span><strong>{{ fcfa(o.to_send) }}</strong></div>
              <div class="ac-line"><span class="adm-muted">Envoyé (en attente)</span><strong>{{ fcfa(o.sent) }}</strong></div>
              <div class="ac-line"><span class="adm-muted">Rejets</span><strong [class.ac-late]="o.rejected > 0">{{ fcfa(o.rejected) }}</strong></div>
              <div class="ac-line"><span class="adm-muted">Encaissé</span><strong>{{ fcfa(o.paid) }}</strong></div>
              @if (canEdit()) {
                <button type="button" class="btn btn--primary" [class.btn--off]="o.to_send === 0" [disabled]="o.to_send === 0 || busy()" (click)="generate(o.id, o.name)">Générer le bordereau</button>
              }
            </section>
          }
        </div>

        <section class="panel bl-stack" aria-label="Rejets à traiter">
          <strong class="bl-h2">Rejets à traiter</strong>
          @for (r of d.rejects; track r.id) {
            <div class="ac-reject"><span><strong>{{ r.organism }} · {{ r.patient }}</strong><br /><small class="adm-muted">{{ r.invoice }}</small></span><span>{{ r.reason }}</span><strong>{{ fcfa(r.amount) }}</strong>
              @if (canEdit()) { <button type="button" class="btn btn--outline" [disabled]="busy()" (click)="fix(r.id)">Corriger et renvoyer</button> }</div>
          } @empty { <p class="adm-muted">Aucun rejet à traiter.</p> }
        </section>

        <section class="panel bl-stack" aria-label="Bordereaux">
          <strong class="bl-h2">Bordereaux</strong>
          @for (b of d.batches; track b.id) {
            <div class="ac-reject"><span><strong>{{ b.code }} · {{ b.organism }}</strong><br /><small class="adm-muted">Période {{ b.period }} · envoyé le {{ b.sent }}</small></span>
              <span class="status" [class]="'status status--' + (b.status === 'Soldé' ? 'success' : 'warning')">{{ b.status }}</span><strong>{{ fcfa(b.status === 'Soldé' ? (b.settled_amount ?? 0) : b.total) }}</strong>
              @if (b.status === 'Envoyé' && canEdit()) { <button type="button" class="btn btn--outline" (click)="startSettle(b)">Enregistrer le règlement</button> } @else { <span></span> }</div>
          } @empty { <p class="adm-muted">Aucun bordereau généré.</p> }
        </section>
      }
    </div>

    @if (settling(); as b) {
      <app-confirm-modal [title]="'Règlement du bordereau ' + b.code" confirmLabel="Solder le bordereau" [busy]="busy()" (confirmed)="settle()" (cancelled)="settling.set(null)">
        <span class="bl-stack">
          <span class="adm-muted">Cochez les lignes rejetées par {{ b.organism }} et donnez le motif ; le montant reçu doit correspondre au reste.</span>
          @for (c of b.claims; track c.id) {
            <span class="ac-claim">
              <label class="ac-claim__row"><input type="checkbox" [checked]="rejected()[c.id] !== undefined" (change)="toggle(c.id, $any($event.target).checked)" />
                <span><strong>{{ c.patient }}</strong> <small class="adm-muted">{{ c.invoice }}</small></span><strong>{{ fcfa(c.amount) }}</strong></label>
              @if (rejected()[c.id] !== undefined) { <input class="adm-input" placeholder="Motif du rejet" aria-label="Motif du rejet" [value]="rejected()[c.id]" (input)="reason(c.id, $any($event.target).value)" /> }
            </span>
          }
          <label class="adm-field"><span>Montant reçu (FCFA)</span><input class="adm-input" inputmode="numeric" [value]="received()" (input)="received.set($any($event.target).value)" /></label>
          <span class="adm-muted">Lignes encaissées : {{ fcfa(expected()) }}</span>
          <label class="adm-field"><span>Référence du virement</span><input class="adm-input" [value]="reference()" (input)="reference.set($any($event.target).value)" /></label>
        </span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TiersPayantsComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly data = signal<ClaimsOverview | null>(null);
  protected readonly period = signal(currentMonth());
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.ComptabiliteModifier));
  protected readonly settling = signal<ClaimBatchView | null>(null);
  protected readonly rejected = signal<Record<number, string>>({});
  protected readonly received = signal('');
  protected readonly reference = signal('');
  protected readonly expected = computed(() => (this.settling()?.claims ?? []).filter((c) => this.rejected()[c.id] === undefined).reduce((sum, c) => sum + c.amount, 0));

  constructor() {
    this.api.claims().subscribe({ next: (d) => this.data.set(d), error: (e) => this.toast.error(errorText(e)) });
  }

  private run(call: ReturnType<AccountingService['claims']>, success: string, done?: () => void): void {
    this.busy.set(true);
    call.subscribe({
      next: (d) => {
        this.busy.set(false);
        this.data.set(d);
        this.toast.success(success);
        done?.();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected generate(id: number, name: string): void {
    this.run(this.api.generateBatch(id, this.period()), `Bordereau ${name} généré.`);
  }

  protected fix(claimId: number): void {
    this.run(this.api.fixClaim(claimId), 'Ligne corrigée et ajoutée au prochain bordereau.');
  }

  protected startSettle(b: ClaimBatchView): void {
    this.settling.set(b);
    this.rejected.set({});
    this.reference.set('');
    this.received.set(String(b.total));
  }

  protected toggle(id: number, on: boolean): void {
    this.rejected.update((r) => {
      const next = { ...r };
      if (on) next[id] = '';
      else delete next[id];
      return next;
    });
    this.received.set(String(this.expected()));
  }

  protected reason(id: number, text: string): void {
    this.rejected.update((r) => ({ ...r, [id]: text }));
  }

  protected settle(): void {
    const b = this.settling();
    if (!b) return;
    const received = parseInt(this.received().replace(/\D/g, ''), 10) || 0;
    this.run(this.api.settleBatch(b.id, received, this.reference(), this.rejected()), `Bordereau ${b.code} soldé.`, () => this.settling.set(null));
  }
}
