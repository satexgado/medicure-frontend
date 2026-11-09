import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AlertsComponent } from '../alerts.component';
import { Bar, sep } from '../data/direction.model';
import { DirectionStore } from '../data/direction.store';
import { KpiGridComponent } from '../kpi-grid.component';

/** Direction générale : recettes encaissées dans le temps et activité par service et spécialité. */
@Component({
  selector: 'app-dr-general',
  imports: [KpiGridComponent, AlertsComponent],
  templateUrl: './generale.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GeneraleComponent {
  protected readonly store = inject(DirectionStore);
  protected readonly sep = sep;

  protected readonly serviceLabel = computed(() => this.store.data()?.options.services[this.store.service()] ?? '');
  protected readonly revenue = computed(() => this.scale(this.store.data()?.general.revenue_series ?? []));
  protected readonly revenueTotal = computed(() => (this.store.data()?.general.revenue_series ?? []).reduce((s, b) => s + b.value, 0));
  protected readonly activity = computed(() => this.scale(this.store.data()?.general.activity ?? []));

  /** Hauteur relative (0–100) de chaque barre par rapport à la plus grande. */
  private scale(bars: Bar[]): (Bar & { pct: number })[] {
    const max = Math.max(1, ...bars.map((b) => b.value));
    return bars.map((b) => ({ ...b, pct: Math.round((b.value / max) * 100) }));
  }
}
