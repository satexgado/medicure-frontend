export type Tone = 'neutral' | 'primary' | 'success' | 'warning' | 'info' | 'offline';

// ---- Ma journée ----
export interface DayRow {
  appointment_id: number;
  start: string;
  patient: { code: string; nom_complet: string; age: number | null };
  motif: string;
  status: string;
  status_label: string;
  tone: Tone;
  wait_minutes: number | null;
  priority: boolean;
}

export interface DoctorDay {
  now: { date: string; time: string };
  practitioner: { id: number; name: string; specialty: string; room: string | null };
  appointments: DayRow[];
}

export interface CriticalResult {
  id: number;
  patient: { code: string; nom_complet: string };
  location: string | null;
  test: string;
  value: string;
  unit: string | null;
  reference: string | null;
  validated_by: string | null;
  validated_at: string;
  called_at: string | null;
  acknowledged_at: string | null;
}

export interface DoctorAlerts {
  critical: CriticalResult[];
  pending_critical: number;
  notices: { id: number; patient: string; patient_code: string; summary: string }[];
  late_care: { patient: string; patient_code: string; detail: string; scheduled: string; minutes: number } | null;
  late_care_count: number;
}

export interface CareTaskRow {
  id: number;
  time: string;
  patient: string;
  patient_code: string;
  room: string;
  acte: string;
  status: 'À faire' | 'Fait' | 'Non fait' | 'Reporté' | 'En retard';
  by: string;
  reason: string | null;
}

// ---- Dossier patient ----
export interface Vitals {
  recorded_at: string;
  recorded_by: string | null;
  systolic: number | null;
  diastolic: number | null;
  pulse: number | null;
  temperature: number | null;
  respiratory_rate: number | null;
  spo2: number | null;
  weight_kg: number | null;
  flags: Partial<Record<'blood_pressure' | 'pulse' | 'temperature' | 'respiratory_rate' | 'spo2', boolean>>;
}

export interface ChronologyEvent {
  id: number;
  kind: 'Consultation' | 'Hospitalisation' | 'Résultat' | 'Compte rendu';
  title: string;
  text: string | null;
  author: string | null;
  date: string;
}

export interface MedicalFile {
  patient: {
    code: string;
    nom_complet: string;
    sexe: 'F' | 'M';
    age: number | null;
    date_naissance: string | null;
    couverture: { type: string; organisme: string | null; part: number | null };
  };
  allergies: { substance: string; kind: string }[];
  antecedents: { label: string; neutral: boolean }[];
  traitements: { label: string; neutral: boolean }[];
  vitals: {
    latest: Vitals | null;
    /** 3 dernières prises datées, de la plus récente à la plus ancienne (tiroir « Dossier » de la consultation). */
    recent: (Vitals & { date: string })[];
    series: { tension: number[]; pouls: number[]; temperature: number[]; poids: number[] };
  };
  /** Résultats VALIDÉS récents : biologie (drapeau H/B/C du serveur) et conclusions d'imagerie. */
  recent_results: RecentResult[];
  chronology: ChronologyEvent[];
  open_consultation_id: number | null;
}

// ---- Consultation ----
export interface PrescriptionEvent {
  kind: string;
  from: string | null;
  to: string | null;
  message: string | null;
  when: string;
  user: string | null;
}

export interface PrescriptionLine {
  id: number;
  name: string;
  forme: string;
  dose: string;
  posologie: string;
  duree: string;
  status: 'active' | 'removed';
  allergy_status: 'pending' | 'overridden' | null;
  allergy_substance: string | null;
  allergy_reason: string | null;
  events: PrescriptionEvent[];
}

export interface PlanItem {
  id: number;
  type: string;
  detail: string;
  mode: 'precis' | 'freq' | 'mms';
  every_hours: number | null;
  at_time: string | null;
  priority: 'Normale' | 'Haute';
  note: string | null;
  status: 'active' | 'stopped';
  rule: string;
  history: string[];
  marks: { offset: number; label: string }[];
}

export interface Act {
  label: string;
  origin: string;
  amount: number;
}

export interface Consultation {
  id: number;
  status: 'en_cours' | 'cloturee';
  can_modify: boolean;
  patient: { code: string; nom_complet: string };
  practitioner: { id: number; short_name: string };
  started_at: string;
  closed_at: string | null;
  model: string;
  models: string[];
  model_fields_spec: Record<string, string[]>;
  motif: string | null;
  histoire: string | null;
  examen: string | null;
  model_fields: Record<string, string>;
  hypotheses: string | null;
  diagnosis: { code: string; label: string } | null;
  conclusion: string | null;
  today_vitals: Vitals | null;
  prescription: { validated_at: string | null; lines: PrescriptionLine[] };
  lab: { code: string | null; status: string | null; urgent: boolean; clinical_info?: string | null; selected: string[]; total: number };
  plan: { range: number; base: string; items: PlanItem[] };
  documents: Record<string, { recipient: string | null; body: string | null }>;
  recap: {
    diagnosis: string | null;
    prescription_count: number;
    prescription_validated: boolean;
    pending_allergy_alerts: number;
    lab_count: number;
    lab_urgent: boolean;
    care_items: number;
    img_count: number;
  };
  acts: Act[];
  acts_total: number;
  counts: { ordo: number; lab: number; plan: number; img: number };
  /** Demandes d'imagerie faites depuis cette consultation (hors annulées). */
  imaging: { id: number; code: string; exam: string; urgent: boolean; status: string }[];
}

export interface RecentResult {
  type: 'lab' | 'imagerie';
  label: string;
  value: string | null;
  unit: string | null;
  flag: string | null;
  date: string | null;
}

export interface Drug {
  id: number;
  name: string;
  forme: string;
  dose: string;
  default_posologie: string;
  default_duree: string;
}

export interface LabGroup {
  name: string;
  items: { code: string; label: string; price: number }[];
}

export interface ConsultationPatch {
  motif?: string | null;
  histoire?: string | null;
  examen?: string | null;
  hypotheses?: string | null;
  conclusion?: string | null;
  model?: string;
  model_fields?: Record<string, string>;
  diagnosis_code?: string | null;
}

export interface PlanPayload {
  type: string;
  detail: string;
  mode: 'precis' | 'freq' | 'mms';
  every_hours: number | null;
  at_time: string | null;
  start_at: string;
  duration_hours: number;
  priority: string;
  note: string;
}

export interface Cim10 {
  code: string;
  label: string;
}
