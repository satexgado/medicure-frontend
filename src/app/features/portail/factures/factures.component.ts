import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fcfa } from '../../caisse/data/cash.util';
import { BILL_TONE, BillItem } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { VisiteDuJourComponent } from '../visite/visite-du-jour.component';

/** Mes factures : statut et reste à payer de chacune. */
@Component({
  selector: 'app-portail-factures',
  imports: [RouterLink, VisiteDuJourComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      @if (portal.user()?.companion) { <app-visite-du-jour /> }
      @for (b of bills(); track b.id) {
        <a class="pt-bill" [routerLink]="['/portail/factures', b.id]">
          <span class="pt-bill__top"><strong>{{ b.title }}</strong><span [class]="'pt-badge pt-badge--' + tone[b.status]">{{ b.status }}</span></span>
          <span class="pt-bill__bot"><span class="pt-muted">{{ b.date }}</span><strong>{{ b.due ? fcfa(b.due) + ' à payer' : 'Soldée' }}</strong></span>
        </a>
      } @empty {
        @if (bills() !== null) { <div class="pt-empty">Aucune facture.</div> }
      }
    </div>
  `,
})
export class PortailFacturesComponent {
  protected readonly portal = inject(PortalService);

  protected readonly fcfa = fcfa;
  protected readonly tone = BILL_TONE;
  protected readonly bills = signal<BillItem[] | null>(null);

  constructor() {
    this.portal.bills().subscribe({ next: (b) => this.bills.set(b), error: () => this.bills.set([]) });
  }
}
