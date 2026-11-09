import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ALERT_COLORS } from './data/direction.model';
import { DirectionStore } from './data/direction.store';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Alertes issues des autres modules (stocks, résultat critique, caisse, urgences), chacune renvoyant vers son écran. */
@Component({
  selector: 'app-dr-alerts',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="dr-alerts" aria-label="Alertes">
      <strong class="dr-h">Alertes</strong>
      @for (a of store.data()?.alerts; track a.key) {
        <a class="dr-alert" [routerLink]="a.link" [style.box-shadow]="'inset 4px 0 0 ' + colors[a.tone]">
          <mc-icon [name]="a.icon" aria-hidden="true" [style.color]="colors[a.tone]"></mc-icon>
          <span class="dr-alert__txt"><strong>{{ a.title }}</strong><span>{{ a.text }}</span></span>
        </a>
      }
    </aside>
  `,
})
export class AlertsComponent {
  protected readonly store = inject(DirectionStore);
  protected readonly colors = ALERT_COLORS;
}
