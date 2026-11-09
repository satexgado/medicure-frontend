import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CashService } from './data/cash.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Cadre de la caisse : bandeau « journée clôturée » au-dessus de l'écran courant. */
@Component({
  selector: 'app-caisse-layout',
  imports: [IconComponent, RouterOutlet],
  template: `
    @if (cash.day(); as d) {
      @if (d.locked) {
        <div class="cash-locked" role="status">
          <mc-icon name="lock" aria-hidden="true"></mc-icon>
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
