import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { BillDetail } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Détail d'une facture (lignes, prise en charge, déjà payé, reste à payer) et demande de paiement mobile, confirmée ensuite par la caisse. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-facture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (bill(); as b) {
      <div class="pt-stack">
        <section class="pt-card" aria-label="Détail de la facture">
          <strong class="pt-card__big">{{ b.title }} · {{ b.date }}</strong>
          @for (l of b.lines; track $index) { <div class="pt-line"><span>{{ l.label }}</span><span>{{ fcfa(l.amount) }}</span></div> }
          @if (b.coverage) { <div class="pt-line pt-line--muted"><span>Pris en charge{{ b.coverage_label ? ' (' + b.coverage_label + ')' : '' }}</span><span>− {{ fcfa(b.coverage) }}</span></div> }
          @if (b.discount) { <div class="pt-line pt-line--muted"><span>Remise</span><span>− {{ fcfa(b.discount) }}</span></div> }
          <div class="pt-line pt-line--muted"><span>Déjà payé</span><span>− {{ fcfa(b.paid) }}</span></div>
          <div class="pt-line pt-line--total"><span>Reste à payer</span><span>{{ fcfa(b.due) }}</span></div>
        </section>

        @if (b.pending; as p) {
          <div class="pt-info" role="status"><mc-icon name="hourglass_top" aria-hidden="true"></mc-icon>Demande {{ p.mode }} de {{ fcfa(p.amount) }} envoyée : en attente de confirmation par la caisse.</div>
        }
        @if (b.can_pay) {
          <div class="pt-grid3" role="group" aria-label="Mode de paiement">
            @for (m of b.modes; track m) { <button type="button" class="pt-choice" [class.pt-choice--on]="mode() === m" [attr.aria-pressed]="mode() === m" (click)="mode.set(m)">{{ short(m) }}</button> }
          </div>
          <label class="pt-field"><span>Numéro {{ mode() }}</span><input class="pt-input" inputmode="tel" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
          <button type="button" class="pt-btn pt-btn--primary" [disabled]="busy()" (click)="pay(b)">Payer {{ fcfa(b.due) }}</button>
          <p class="pt-muted">Le paiement est enregistré quand la caisse reçoit la confirmation de votre opérateur.</p>
        }

        @for (r of b.receipts; track r.code) {
          <div class="pt-row"><mc-icon name="receipt_long" class="pt-row__icon" aria-hidden="true"></mc-icon><span class="pt-row__txt"><strong>Reçu {{ r.code }}</strong><span class="pt-muted">{{ r.date }} · {{ fcfa(r.amount) }}</span></span></div>
        }
      </div>
    }
  `,
})
export class PortailFactureComponent {
  readonly id = input.required<string>();

  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly fcfa = fcfa;
  protected readonly bill = signal<BillDetail | null>(null);
  protected readonly mode = signal('Orange Money');
  protected readonly phone = signal('');
  protected readonly busy = signal(false);
  protected readonly canPay = computed(() => !!this.bill()?.can_pay);

  constructor() {
    effect(() => {
      this.portal.bill(this.id()).subscribe({ next: (b) => this.bill.set(b), error: () => void this.router.navigate(['/portail/factures']) });
    });
  }

  protected short(m: string): string {
    return m.replace(' Money', '');
  }

  protected pay(b: BillDetail): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.portal.pay(b.id, this.mode(), this.phone()).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.bill.set(r);
        this.toast.success('Demande de paiement envoyée. Confirmez sur votre téléphone.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
