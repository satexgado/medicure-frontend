import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { VitalRow } from '../data/nursing.model';
import { NursingStore } from '../data/nursing.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

interface ChartDef {
  key: 'systolic' | 'pulse' | 'temperature';
  label: string;
  color: string;
  min: number;
  max: number;
}

const CHARTS: ChartDef[] = [
  { key: 'systolic', label: 'Tension systolique (cmHg)', color: 'var(--color-accent)', min: 8, max: 20 },
  { key: 'pulse', label: 'Pouls (bpm)', color: 'var(--color-info)', min: 50, max: 130 },
  { key: 'temperature', label: 'Température (°C)', color: 'var(--color-warning-text)', min: 35, max: 41 },
];
const TOP = 5;
const HEIGHT = 80;

/** Courbes de constantes (zone verte = normes) et tableau du plus récent au plus ancien. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-courbes',
  templateUrl: './courbes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourbesComponent {
  protected readonly store = inject(NursingStore);

  readonly patient = input<string>();
  /** Intégré à l'écran « Patient » : pas de sélecteur ni de titre. */
  readonly embedded = input(false);
  private readonly picked = signal<string | null>(null);
  protected readonly code = computed(() => this.picked() ?? this.patient() ?? this.store.patients()[0]?.code ?? null);
  protected readonly current = computed(() => this.store.patients().find((p) => p.code === this.code()) ?? null);
  protected readonly history = computed(() => this.store.histories()[this.code() ?? ''] ?? null);

  protected readonly charts = computed(() => {
    const h = this.history();
    if (!h) return [];
    return CHARTS.map((c) => {
      const values = h.series[c.key];
      const y = (v: number) => TOP + HEIGHT - ((v - c.min) / (c.max - c.min)) * HEIGHT;
      const [lo, hi] = h.norms[c.key] ?? [c.min, c.max];
      const top = y(hi ?? c.max);
      const points = values.map((v, i) => `${(values.length < 2 ? 120 : 10 + (i * 220) / (values.length - 1)).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      return {
        ...c, points, bandY: top.toFixed(1), bandH: Math.max(0, y(lo ?? c.min) - top).toFixed(1),
        last: values.length ? String(values[values.length - 1]).replace('.', ',') : '—',
      };
    });
  });

  constructor() {
    void this.store.loadPatients();
    effect(() => {
      const code = this.code();
      if (code) void this.store.loadVitals(code);
    });
  }

  protected choose(code: string): void {
    this.picked.set(code);
  }

  protected when(r: VitalRow): string {
    return r.date === this.store.today() || r.unsynced ? r.time : `${r.date.slice(8, 10)}/${r.date.slice(5, 7)} ${r.time}`;
  }

  protected ta(r: VitalRow): string {
    return r.systolic === null && r.diastolic === null ? '—' : `${r.systolic ?? '—'}/${r.diastolic ?? '—'}`;
  }

  protected fmt(v: number | null, unit = ''): string {
    return v === null ? '—' : `${String(v).replace('.', ',')}${unit}`;
  }
}
