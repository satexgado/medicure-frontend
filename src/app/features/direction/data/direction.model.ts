export type Period = 'jour' | 'semaine' | 'mois';

export interface Kpi {
  key: 'patients' | 'rdv' | 'wait' | 'occupancy' | 'revenue' | 'unpaid';
  label: string;
  value: number | { done: number; cancelled: number; absent: number } | null;
  unit: string | null;
  delta: number | null;
  delta_kind: 'percent' | 'absence' | 'goal' | 'points' | 'invoices';
  definition: string;
  /** Précision affichée sous la valeur (ex. attentes écartées de la moyenne) ; null sinon. */
  note?: string | null;
}

export interface Alert {
  key: string;
  icon: string;
  title: string;
  text: string;
  tone: 'danger' | 'warning' | 'ok';
  link: string;
}

export interface Bar {
  label: string;
  value: number;
}

export interface DirectionDashboard {
  period: Period;
  service: string;
  from: string;
  to: string;
  generated_at: string;
  kpis: Kpi[];
  general: { revenue_series: Bar[]; activity: Bar[] };
  medical: {
    lab: { labels: string[]; all: (number | null)[]; urgent: (number | null)[] };
    lab_goal_hours: number;
    occupancy: { label: string; percent: number | null }[];
    occupancy_goal: number;
    zones: { label: string; color: string; value: number }[];
  };
  alerts: Alert[];
  options: { periods: Record<Period, string>; services: Record<string, string> };
}

export const ALERT_COLORS: Record<Alert['tone'], string> = { danger: 'var(--color-danger)', warning: 'var(--color-warning)', ok: 'var(--color-success)' };

/** « 1845000 » → « 1 845 000 ». */
export function sep(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Valeur d'un indicateur telle qu'affichée (« — » quand l'indicateur n'a pas de mesure ou ne se ventile pas). */
export function kpiValue(k: Kpi): string {
  const v = k.value;
  if (v === null) return '—';
  if (typeof v === 'object') return `${sep(v.done)} / ${sep(v.cancelled)} / ${sep(v.absent)}`;
  return k.unit === 'FCFA' ? `${sep(v)} F` : k.unit ? `${sep(v)} ${k.unit}` : sep(v);
}

/** Ligne sous la valeur : variation, objectif ou compteur, avec sa tonalité. */
export function kpiDelta(k: Kpi, service: string): { text: string; tone: 'good' | 'warn' | 'bad' | 'muted' } {
  if (k.value === null) return { text: service === 'all' ? 'Pas encore de mesure' : 'Non ventilé par service', tone: 'muted' };
  const d = k.delta;
  switch (k.delta_kind) {
    case 'percent': return d === null ? { text: 'Pas de période précédente', tone: 'muted' } : { text: `${d > 0 ? '+' : ''}${d} % vs période précédente`, tone: d >= 0 ? 'good' : 'bad' };
    case 'absence': return { text: d === null ? '—' : `Absences ${d} %`, tone: d !== null && d > 10 ? 'bad' : 'warn' };
    case 'goal': return { text: `Objectif ≤ ${d} min`, tone: typeof k.value === 'number' && k.value > (d ?? 0) ? 'warn' : 'good' };
    case 'points': return d === null ? { text: '—', tone: 'muted' } : { text: `${d > 0 ? '+' : ''}${d} points`, tone: d >= 0 ? 'good' : 'warn' };
    default: return { text: `${d ?? 0} facture${(d ?? 0) > 1 ? 's' : ''}`, tone: 'bad' };
  }
}
