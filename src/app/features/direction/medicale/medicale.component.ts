import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AlertsComponent } from '../alerts.component';
import { DirectionStore } from '../data/direction.store';
import { KpiGridComponent } from '../kpi-grid.component';

const W = 600;
const H = 180;

/** Direction médicale : délai de rendu des analyses (objectif), occupation des lits par service, visites à domicile par zone. */
@Component({
  selector: 'app-dr-medical',
  imports: [KpiGridComponent, AlertsComponent],
  templateUrl: './medicale.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedicaleComponent {
  protected readonly store = inject(DirectionStore);

  protected readonly serviceLabel = computed(() => this.store.data()?.options.services[this.store.service()] ?? '');
  protected readonly lab = computed(() => this.store.data()?.medical.lab ?? { labels: [], all: [], urgent: [] });
  /** Échelle verticale : au moins 6 h, jamais sous l'objectif ni sous la plus grande mesure. */
  private readonly max = computed(() => Math.max(6, (this.store.data()?.medical.lab_goal_hours ?? 4) * 1.5, ...this.lab().all.filter((v): v is number => v !== null), ...this.lab().urgent.filter((v): v is number => v !== null)));
  protected readonly goalY = computed(() => this.y(this.store.data()?.medical.lab_goal_hours ?? 4));
  protected readonly all = computed(() => this.segments(this.lab().all));
  protected readonly urgent = computed(() => this.segments(this.lab().urgent));
  protected readonly goalPct = computed(() => this.store.data()?.medical.occupancy_goal ?? 80);
  protected readonly zones = computed(() => {
    const zones = this.store.data()?.medical.zones ?? [];
    const max = Math.max(1, ...zones.map((z) => z.value));
    return zones.map((z) => ({ ...z, pct: Math.round((z.value / max) * 100) }));
  });

  private y(hours: number): number {
    return Math.round(170 - (hours / this.max()) * 160);
  }

  /** Lignes brisées par tronçon continu : un jour sans mesure interrompt la courbe au lieu de l'inventer. */
  private segments(values: (number | null)[]): string[] {
    const step = values.length > 1 ? (W - 20) / (values.length - 1) : 0;
    const out: string[] = [];
    let current: string[] = [];
    values.forEach((v, i) => {
      if (v === null) {
        if (current.length) out.push(current.join(' '));
        current = [];
      } else {
        current.push(`${Math.round(10 + i * step)},${this.y(v)}`);
      }
    });
    if (current.length) out.push(current.join(' '));
    return out;
  }

  protected readonly width = W;
  protected readonly height = H;
}
