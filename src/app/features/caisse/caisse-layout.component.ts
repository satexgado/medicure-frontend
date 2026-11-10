import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { CashService } from './data/cash.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { SectionTabsComponent } from '../../shared/ui/section-tabs/section-tabs.component';

const FILE_TABS = ['/caisse/jour', '/caisse/impayes'];
const DAY_TABS = ['/caisse/operations', '/caisse/cloture'];

/**
 * Cadre de la caisse : deux pages à onglets — « À encaisser » (File : à encaisser · impayés) et « Journée » (opérations · clôture) —,
 * état de la journée au-dessus des onglets de « Journée », bandeau « journée clôturée » au-dessus de l'écran courant.
 */
@Component({
  selector: 'app-caisse-layout',
  imports: [IconComponent, RouterOutlet, SectionTabsComponent],
  template: `
    @if (cash.day(); as d) {
      @if (d.locked) {
        <div class="cash-locked" role="status">
          <mc-icon name="lock" aria-hidden="true"></mc-icon>
          Journée du {{ d.date }} clôturée à {{ d.closed_at }} par {{ d.closed_by }}. Plus aucune opération possible sur cette journée.
        </div>
      }
    }
    @if (isDay() && cash.day(); as d) {
      <p class="cash-daybar">
        <span class="status" [class]="d.locked ? 'status' : 'status status--success'">
          {{ d.locked ? 'Verrouillée à ' + d.closed_at : 'Journée ouverte' }}
        </span>
      </p>
    }
    <mc-section-tabs [paths]="tabs()" [label]="isDay() ? 'Journée de caisse' : 'File de caisse'" />
    <router-outlet />
  `,
  styles: `.cash-daybar { margin: 0 0 var(--space-3); }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CaisseLayoutComponent {
  protected readonly cash = inject(CashService);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly isDay = computed(() => /^\/caisse\/(operations|cloture|journee)/.test(this.url()));
  protected readonly tabs = computed(() => (this.isDay() ? DAY_TABS : FILE_TABS));
}
