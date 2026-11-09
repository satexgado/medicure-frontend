export type SurgeryStatus = 'Programmée' | 'Patient préparé' | 'En salle' | 'Réveil' | 'Terminée' | 'Annulée';

/** Couleurs de statut (fond, trait) : une seule définition pour la légende, le planning et l'en-tête. */
export const SURGERY_TONE: Record<SurgeryStatus, { bg: string; fg: string }> = {
  Programmée: { bg: 'var(--color-sunken)', fg: 'var(--color-text-secondary)' },
  'Patient préparé': { bg: 'var(--color-warning-tint)', fg: 'var(--color-warning-text)' },
  'En salle': { bg: 'var(--color-info-tint)', fg: 'var(--color-info-text)' },
  Réveil: { bg: 'var(--color-accent-tint)', fg: 'var(--color-accent-text)' },
  Terminée: { bg: 'var(--color-success-tint)', fg: 'var(--color-success-text)' },
  Annulée: { bg: 'var(--color-danger-tint)', fg: 'var(--color-danger-text)' },
};

export interface BlocRoom {
  id: number;
  name: string;
}

export interface BlocOptions {
  rooms: BlocRoom[];
  surgeons: { id: number; short_name: string; specialty: string }[];
  anesthetists: { id: number; short_name: string }[];
  durations: number[];
  anesthesia_types: string[];
  asa: { score: number; label: string }[];
  report_models: { name: string; text: string }[];
  hours: { start: string; end: string; grid: number };
  legend: Exclude<SurgeryStatus, 'Annulée'>[];
  supplies: { drug_id: number; label: string; price: number; stock: number }[];
}

export interface PlanningItem {
  id: number;
  code: string;
  room_id: number;
  patient: string;
  label: string;
  status: SurgeryStatus;
  team: string;
  time: string;
  day: string;
  offset: number;
  duration: number;
}

export interface Planning {
  view: 'day' | 'week';
  from: string;
  to: string;
  label: string;
  rooms: BlocRoom[];
  items: PlanningItem[];
}

export interface SlotRoom {
  room_id: number;
  room: string;
  times: string[];
}

export interface PatientHit {
  code: string;
  name: string;
  age: number | null;
  sex: string;
}

export interface PrepPoint {
  key: string;
  label: string;
  hint: string;
  done: boolean;
  by: string | null;
  at: string | null;
}

export interface ChecklistPhase {
  index: number;
  label: string;
  state: 'done' | 'current' | 'todo';
  items: { index: number; label: string; done: boolean; who: string | null }[];
}

export interface Reading {
  t: string;
  bp: string;
  hr: number;
  spo2: number;
  etco2: number | null;
  event: string | null;
  by: string | null;
}

export interface AldreteCriterion {
  key: string;
  label: string;
  options: string[];
  value: number | null;
}

export interface SupplyLine {
  drug_id: number;
  label: string;
  price: number;
  stock: number;
  quantity: number;
}

export interface Surgery {
  asa: number | null;
  id: number;
  code: string;
  status: SurgeryStatus;
  cancel_reason: string | null;
  patient: { code: string; name: string; age: number | null; sex: string };
  allergies: string[];
  label: string;
  room: string;
  room_id: number;
  date: string;
  day: string;
  time: string;
  duration: number;
  surgeon: string;
  anesthetist: string | null;
  team: string;
  anesthesia_type: string;
  equipment: string | null;
  anesthesia_consult: { date: string; by: string } | null;
  prep: PrepPoint[];
  prepared: boolean;
  checklist: { phase: number; phases: ChecklistPhase[] };
  readings: Reading[];
  aldrete: { criteria: AldreteCriterion[]; score: number; complete: boolean; min: number; released: { by: string; at: string } | null };
  report: { model: string | null; text: string; signed: { by: string; at: string } | null };
  supplies: { lines: SupplyLine[]; total: number; sent_at: string | null };
}

export interface ScheduleBody {
  patient: string;
  label: string;
  room_id: number;
  surgeon_id: number;
  anesthetist_id: number | null;
  anesthesia_type: string;
  equipment: string | null;
  starts_at: string;
  duration_minutes: number;
}

export interface ReadingBody {
  bp: string;
  hr: number;
  spo2: number;
  etco2: number | null;
  event: string | null;
}
