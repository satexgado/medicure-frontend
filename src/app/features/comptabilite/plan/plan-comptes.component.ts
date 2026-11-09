import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { LedgerView } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';

/**
 * Plan de comptes : les comptes, la correspondance « rôle comptable → compte » lue par les écritures et les exports, et les soldes d'ouverture de trésorerie.
 * Les valeurs de départ sont des défauts SYSCOHADA à faire valider par le comptable.
 */
@Component({
  selector: 'app-acc-plan',
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">À valider par le comptable de la polyclinique</span><h1 class="page__title">Plan de comptes</h1></div></div>
      @if (view(); as v) {
        <div class="ac-two">
          <section class="panel bl-stack" aria-label="Correspondance des comptes">
            <strong class="bl-h2">Où vont les écritures</strong>
            @for (m of v.mapping; track m.role) {
              <div class="ac-report">
                <span class="ac-grow"><strong>{{ m.label }}</strong><small class="adm-muted"> · {{ m.role }}</small></span>
                @if (canEdit()) {
                  <select class="adm-input ac-select" [attr.aria-label]="m.label" (change)="setRole(m.role, $any($event.target).value)">
                    @for (a of v.accounts; track a.number) { <option [value]="a.number" [selected]="a.number === m.number">{{ a.number }} · {{ a.label }}</option> }
                  </select>
                  @if (m.number !== m.default && m.default) { <button type="button" class="btn btn--ghost btn--sm" [attr.aria-label]="'Rétablir ' + m.label" (click)="reset(m.role)">Défaut</button> }
                } @else { <span>{{ m.number }}</span> }
              </div>
            }
            @if (canEdit()) {
              <small class="adm-muted">Pour envoyer les ventes d'une origine (ex. Pharmacie) vers un autre compte de produits, ajoutez le compte puis choisissez-le dans la ligne « sales_origin.Pharmacie » (créée au premier choix, ci-dessous).</small>
              <div class="ac-report">
                <input class="adm-input" placeholder="Origine de facture (ex. Pharmacie)" aria-label="Origine de facture" [value]="origin()" (input)="origin.set($any($event.target).value)" />
                <select class="adm-input ac-select" aria-label="Compte de produits" (change)="originAccount.set($any($event.target).value)">
                  <option value="">Compte…</option>
                  @for (a of v.accounts; track a.number) { <option [value]="a.number">{{ a.number }} · {{ a.label }}</option> }
                </select>
                <button type="button" class="btn btn--secondary" [disabled]="origin().trim().length < 2 || !originAccount() || busy()" (click)="addOrigin()">Associer</button>
              </div>
            }
          </section>
          <div class="bl-stack">
            <section class="panel bl-stack" aria-label="Comptes">
              <strong class="bl-h2">Comptes ({{ v.accounts.length }})</strong>
              <div class="ac-accounts">@for (a of v.accounts; track a.number) { <div class="ac-account"><strong>{{ a.number }}</strong><span>{{ a.label }}</span></div> }</div>
              @if (canEdit()) {
                <div class="ac-report">
                  <input class="adm-input" inputmode="numeric" placeholder="N° (3 à 10 chiffres)" aria-label="Numéro de compte" [value]="number()" (input)="number.set($any($event.target).value)" />
                  <input class="adm-input ac-grow" placeholder="Libellé" aria-label="Libellé du compte" [value]="label()" (input)="label.set($any($event.target).value)" />
                  <button type="button" class="btn btn--secondary" [disabled]="!accountOk() || busy()" (click)="addAccount()">Ajouter</button>
                </div>
              }
            </section>
            <section class="panel bl-stack" aria-label="Soldes d'ouverture">
              <strong class="bl-h2">Soldes d'ouverture</strong>
              @for (t of v.treasury; track t.code) {
                <div class="ac-report">
                  <span class="ac-grow"><strong>{{ t.label }}</strong><small class="adm-muted"> · au {{ t.opening_on }}</small></span>
                  @if (canEdit()) {
                    <input class="adm-input ac-amount" inputmode="numeric" [attr.aria-label]="'Solde d\\'ouverture ' + t.label" [value]="t.opening" (change)="setOpening(t.code, $any($event.target).value, t.opening_on)" />
                  } @else { <span>{{ fcfa(t.opening) }}</span> }
                </div>
              }
              <small class="adm-muted">Le solde d'ouverture est le solde réel du compte à la date indiquée ; les mouvements suivants s'y ajoutent.</small>
            </section>
          </div>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanComptesComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly view = signal<LedgerView | null>(null);
  protected readonly busy = signal(false);
  protected readonly number = signal('');
  protected readonly label = signal('');
  protected readonly origin = signal('');
  protected readonly originAccount = signal('');
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.ComptabiliteModifier));
  protected readonly accountOk = computed(() => /^\d{3,10}$/.test(this.number().trim()) && this.label().trim().length >= 3);

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.ledger().subscribe({ next: (v) => this.view.set(v), error: (e) => this.toast.error(errorText(e)) });
  }

  private merge(r: Pick<LedgerView, 'accounts' | 'mapping'>, message: string): void {
    this.busy.set(false);
    this.view.update((v) => (v ? { ...v, ...r } : v));
    this.toast.success(message);
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    this.toast.error(errorText(e));
    this.load();   // les listes reviennent à l'état enregistré
  }

  protected setRole(role: string, number: string): void {
    this.busy.set(true);
    this.api.setRole(role, number).subscribe({ next: (r) => this.merge(r, 'Correspondance enregistrée.'), error: (e) => this.fail(e) });
  }

  protected reset(role: string): void {
    this.busy.set(true);
    this.api.resetRole(role).subscribe({ next: (r) => this.merge(r, 'Compte par défaut rétabli.'), error: (e) => this.fail(e) });
  }

  protected addOrigin(): void {
    this.busy.set(true);
    this.api.setRole(`sales_origin.${this.origin().trim()}`, this.originAccount()).subscribe({
      next: (r) => {
        this.origin.set('');
        this.merge(r, 'Origine associée au compte de produits.');
      },
      error: (e) => this.fail(e),
    });
  }

  protected addAccount(): void {
    if (!this.accountOk() || this.busy()) return;
    this.busy.set(true);
    this.api.addAccount(this.number().trim(), this.label().trim()).subscribe({
      next: (r) => {
        this.number.set('');
        this.label.set('');
        this.merge(r, 'Compte ajouté au plan.');
      },
      error: (e) => this.fail(e),
    });
  }

  protected setOpening(code: string, raw: string, on: string): void {
    this.busy.set(true);
    this.api.setOpening(code, toAmount(raw), on).subscribe({
      next: (v) => {
        this.busy.set(false);
        this.view.set(v);
        this.toast.success("Solde d'ouverture enregistré.");
      },
      error: (e) => this.fail(e),
    });
  }
}
