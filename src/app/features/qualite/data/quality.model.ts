export type Gravity = 'Mineure' | 'Modérée' | 'Grave' | 'Critique';
export type IncidentStatus = 'Déclaré' | 'En analyse' | 'Action en cours' | 'Clôturé';

/** Couleurs de gravité (fond, texte) : une seule définition pour le suivi, l'analyse et les indicateurs. */
export const GRAVITY_TONE: Record<Gravity, { bg: string; fg: string }> = {
  Mineure: { bg: 'var(--color-offline-tint)', fg: 'var(--color-offline)' },
  Modérée: { bg: 'var(--color-warning-tint)', fg: 'var(--color-warning-text)' },
  Grave: { bg: 'var(--color-severe-tint)', fg: 'var(--color-severe-text)' },
  Critique: { bg: 'var(--color-danger)', fg: 'var(--color-on-danger)' },
};

export const STATUS_ICON: Record<IncidentStatus, string> = { Déclaré: 'flag', 'En analyse': 'troubleshoot', 'Action en cours': 'construction', Clôturé: 'task_alt' };
export const TYPE_ICON: Record<string, string> = { Soin: 'healing', Matériel: 'build', Sécurité: 'shield', Informatique: 'computer' };

export interface QualityOptions {
  types: string[];
  gravities: Gravity[];
  services: string[];
  statuses: IncidentStatus[];
  target_days: number;
}

export interface IncidentCard {
  id: number;
  code: string;
  date: string;
  title: string;
  type: string;
  service: string;
  gravity: Gravity;
  status: IncidentStatus;
  by: string;
  late_analysis: boolean;
}

export interface Board {
  columns: { status: IncidentStatus; items: IncidentCard[] }[];
  open: number;
  closed_visible_days: number;
}

export interface ActionView {
  id: number;
  label: string;
  owner: string;
  owner_user_id: number | null;
  due: string;
  due_late: boolean;
  progress: number;
}

export interface IncidentView extends IncidentCard {
  description: string;
  cause: string;
  declared: string;
  can_close: boolean;
  closed: { by: string; at: string } | null;
  actions: ActionView[];
}

export interface Indicators {
  year: number;
  gravities: Gravity[];
  matrix: { type: string; cells: number[]; total: number }[];
  delays: { gravity: Gravity; days: number | null; closed: number }[];
  target_days: number;
  kpis: { key: string; label: string; value: string }[];
}

export interface DeclareBody {
  type: string;
  gravity: string;
  service: string;
  description: string;
  anonymous: boolean;
}

export interface DeclareResult {
  code: string;
  anonymous: boolean;
  message: string;
}
