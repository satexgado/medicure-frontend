import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CashService } from './data/cash.service';

/** Cadre de la caisse : bandeau « journée clôturée » au-dessus de l'écran courant. */
@Component({
  selector: 'app-caisse-layout',
  imports: [RouterOutlet],
  template: `
    @if (cash.day(); as d) {
      @if (d.locked) {
        <div class="cash-locked" role="status">
          <span class="material-symbols-outlined" aria-hidden="true">lock</span>
          Journée du {{ d.date }} clôturée à {{ d.closed_at }} par {{ d.closed_by }}. Plus aucune opération possible sur cette journée.
        </div>
      }
    }
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaisseLayoutComponent {
  protected readonly cash = inject(CashService);
}
