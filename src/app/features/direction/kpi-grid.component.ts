import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Kpi, kpiDelta, kpiValue } from './data/direction.model';
import { DirectionStore } from './data/direction.store';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Six indicateurs avec variation et définition en infobulle (survol ou focus clavier : la définition n'est jamais réservée à la souris). */
@Component({
  imports: [IconComponent],
  selector: 'app-kpi-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dr-kpis">
      @for (k of store.data()?.kpis; track k.key) {
        @let d = delta(k);
        <div class="dr-kpi" tabindex="0" [attr.aria-describedby]="'def-' + k.key" (mouseenter)="hover.set(k.key)" (mouseleave)="hover.set(null)" (focus)="hover.set(k.key)" (blur)="hover.set(null)">
          <span class="dr-kpi__label">{{ k.label }}<mc-icon name="info" aria-hidden="true"></mc-icon></span>
          <strong class="dr-kpi__value">{{ value(k) }}</strong>
          <span [class]="'dr-kpi__delta dr-kpi__delta--' + d.tone">{{ d.text }}</span>
          @if (k.note) { <small class="dr-kpi__note">{{ k.note }}</small> }
          @if (hover() === k.key) { <div class="dr-tip" role="tooltip" [id]="'def-' + k.key"><b>{{ k.label }}</b> : {{ k.definition }}</div> }
        </div>
      }
    </div>
  `,
})
export class KpiGridComponent {
  protected readonly store = inject(DirectionStore);
  protected readonly hover = signal<string | null>(null);

  protected value(k: Kpi): string {
    return kpiValue(k);
  }

  protected delta(k: Kpi) {
    return kpiDelta(k, this.store.service());
  }
}
