export type TaskStatus = 'À faire' | 'Fait' | 'Non fait' | 'Reporté';

export interface NursePatient {
  code: string;
  nom_complet: string;
  room: string;
  allergies: string[];
  /** Bandeau de l’écran « Patient » : identité utile au soin, issue du séjour en cours. */
  sexe?: 'F' | 'M' | null;
  age?: number | null;
  motif?: string | null;
  day?: number | null;
  doctor?: string | null;
  bed?: string | null;
  /** Où se trouve le patient : lit du séjour, passage d'urgences (`Urg.`, box, niveau), ou externe (`Ext.`). */
  place?: { kind: 'lit' | 'urgences' | 'externe'; label: string; box?: string | null; level?: number | null };
  /** Faux : dossier provisoire sans allergie saisie, à écrire « non renseignées » (jamais « aucune »). */
  allergies_known?: boolean;
}

export interface NurseTask {
  id: number;
  time: string;
  scheduled_at: string;
  patient: NursePatient;
  acte: string;
  note: string | null;
  prescriber: string;
  status: TaskStatus;
  late_minutes: number;
  by: string | null;
  at: string | null;
  reason: string | null;
  rescheduled_to: string | null;
  /** Saisie faite hors ligne, pas encore envoyée au serveur (jamais renvoyé par l'API). */
  unsynced?: boolean;
}

export interface NurseTasksResponse {
  now: { date: string; time: string };
  tasks: NurseTask[];
}

export interface TaskResult {
  id: number;
  status: TaskStatus;
  by: string | null;
  at: string | null;
  reason: string | null;
  rescheduled_to: string | null;
}

export type VitalKey = 'systolic' | 'diastolic' | 'pulse' | 'temperature' | 'respiratory_rate' | 'spo2' | 'weight_kg' | 'height_cm' | 'glucose_gl';

export interface VitalRow {
  id: number;
  date: string;
  time: string;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  temperature: number | null;
  respiratory_rate: number | null;
  spo2: number | null;
  weight_kg: number | null;
  height_cm: number | null;
  glucose_gl: number | null;
  pain: number | null;
  bmi: number | null;
  by: string;
  status: 'active' | 'pending' | 'superseded';
  flags: Partial<Record<'blood_pressure' | 'pulse' | 'temperature' | 'respiratory_rate' | 'spo2' | 'glucose', boolean>>;
  unsynced?: boolean;
}

export interface VitalsHistory {
  patient: { code: string; nom_complet: string };
  norms: Record<string, [number | null, number | null]>;
  rows: VitalRow[];
  series: { systolic: number[]; pulse: number[]; temperature: number[] };
}

export interface Transmission {
  id: number;
  patient: { code: string; nom_complet: string };
  when: string;
  cible: string;
  text: string;
  by: string;
  unsynced?: boolean;
}

export interface ConflictVersion {
  key: 'local' | 'server';
  title: string;
  sub: string;
  rows: { k: string; v: string; diff: boolean }[];
}

export interface SyncConflictView {
  id: number;
  entity_type: 'care_task' | 'vital_record';
  status: 'open' | 'resolved';
  resolution: 'local' | 'server' | null;
  patient: { code: string; nom_complet: string };
  title: string;
  versions: ConflictVersion[];
}

/** Réponse 409 d'une saisie rejouée sur une donnée modifiée entre-temps. */
export interface ConflictResponse {
  message: string;
  conflict: SyncConflictView;
}

export interface VitalsInput {
  systolic?: number | null;
  diastolic?: number | null;
  pulse?: number | null;
  temperature?: number | null;
  respiratory_rate?: number | null;
  spo2?: number | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  glucose_gl?: number | null;
  pain?: number | null;
}

export const NON_FAIT_REASONS = ['Refus du patient', 'Produit indisponible', 'Patient absent (examen)', 'Contre-indication constatée'];
export const REPORT_REASONS = ['Patient absent (examen)', 'Patient dort', "Attente d'avis médical", 'Autre urgence en cours'];
export const POSTPONE_DELAYS = [30, 60, 120];
export const CIBLES = ['Surveillance', 'Douleur', 'Alimentation', 'Comportement', 'Pansement', 'Sortie'];
