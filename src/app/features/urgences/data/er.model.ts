export type ErStatus = 'Attente triage' | 'Attente' | 'En soins' | 'Attente résultats' | 'Orientation';

export interface ErRow {
  id: number;
  code: string;
  name: string;
  unknown: boolean;
  patient_code: string | null;
  sex: string | null;
  age: string | null;
  motif: string | null;
  arrival_mode: string | null;
  arrived: string;
  elapsed: number;
  level: number | null;
  level_label: string | null;
  delay: number;
  overdue: boolean;
  box: string | null;
  status: ErStatus;
  staff: string | null;
  orientation: string | null;
}

export interface ErBoard {
  now: string;
  rows: ErRow[];
  counts: { level: number; label: string; count: number }[];
  untriaged: number;
  overdue: number;
  total: number;
}

export interface ErLevel {
  level: number;
  label: string;
  delay: number;
}

export interface ErOptions {
  motifs: string[];
  arrival_modes: string[];
  age_labels: string[];
  sexes: Record<string, string>;
  levels: ErLevel[];
}

/** Colonne patient de la visite : `linked` faux = dossier non rattaché (identité à rapprocher), rien d'autre n'est servi. */
export interface ErPatientInfo {
  linked: boolean;
  allergies?: string[];
  antecedents?: string[];
  /** Absents sans le droit administratif. */
  telephone?: string | null;
  couverture?: string;
  urgence_nom?: string | null;
  urgence_tel?: string | null;
}

export interface ErVisitView extends ErRow {
  triaged_at: string | null;
  triaged_by: string | null;
  patient_info: ErPatientInfo;
  vitals: Record<string, string>;
  acts: { label: string; at: string; by: string }[];
  labs: { label: string; code: string; request: string }[];
  observations: string | null;
  practitioner_id: number | null;
  orientation_note: string | null;
  options: { levels: ErLevel[]; boxes: string[]; acts: string[]; labs: string[]; orientations: Record<string, string>; doctors: { id: number; name: string }[] };
}

export interface ErMatch {
  code: string;
  name: string;
  age: number | null;
  sex: string | null;
  /** Pastille « Allergie » pour choisir le bon dossier (jamais l'allergie elle-même). */
  has_allergy: boolean;
}

export interface Registration {
  name?: string;
  sex?: string;
  age_label?: string;
  motif?: string;
  arrival_mode?: string;
  /** Dossier retrouvé à l'enregistrement : rattache le passage d'emblée (évite un doublon). */
  patient?: string;
}

/** Couleurs des niveaux de gravité (maquette) : fond et texte. */
export const LEVEL_STYLE: Record<number, { bg: string; fg: string }> = {
  1: { bg: 'var(--triage-1-bg)', fg: 'var(--triage-1-fg)' },
  2: { bg: 'var(--triage-2-bg)', fg: 'var(--triage-2-fg)' },
  3: { bg: 'var(--triage-3-bg)', fg: 'var(--triage-3-fg)' },
  4: { bg: 'var(--triage-4-bg)', fg: 'var(--triage-4-fg)' },
  5: { bg: 'var(--triage-5-bg)', fg: 'var(--triage-5-fg)' },
};
export const UNTRIAGED_STYLE = { bg: 'var(--color-border)', fg: 'var(--color-text-primary)' };

export const STATUS_TONE: Record<ErStatus, string> = {
  'Attente triage': '',
  Attente: 'warning',
  'En soins': 'info',
  'Attente résultats': 'warning',
  Orientation: 'primary',
};

/** « 25 min », « 1 h 20 ». */
export function duration(min: number): string {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}

export const ORIENTATION_ICONS: Record<string, string> = { home: 'home', hosp: 'bed', bloc: 'surgical', ext: 'local_shipping' };
