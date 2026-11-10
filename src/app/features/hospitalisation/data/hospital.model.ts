export type BedStatus = 'libre' | 'occupe' | 'nettoyage' | 'reserve' | 'bloque';

export interface PlanBed {
  id: number;
  code: string;
  service: string;
  room: string;
  status: BedStatus;
  block_reason: string | null;
  stay: { id: number; patient: string; code: string; day: number; doctor: string | null } | null;
  reserved: { code: string; name: string; note: string | null } | null;
}

export interface HospitalPlan {
  services: { code: string; label: string; occupancy: number; free: number }[];
  occupancy: number;
  statuses: Record<BedStatus, string>;
  beds: PlanBed[];
  moves: { when: string; what: string }[];
  doctors: { id: number; name: string }[];
  transfer_reasons: string[];
  expected_days: number[];
}

export interface StayStep {
  key: 'cr' | 'ordo' | 'rdv' | 'bill';
  label: string;
  done: boolean;
  value: string | null;
}

export interface StayView {
  id: number;
  code: string;
  status: 'En cours' | 'Sorti';
  motif: string;
  patient: { code: string; name: string; age: number | null; sex: string | null; allergies: string[]; phone?: string | null; coverage?: string; emergency_name?: string | null; emergency_phone?: string | null };
  bed: { id: number; code: string; service: string } | null;
  day: number;
  expected_days: number;
  doctor: string | null;
  advance: number;
  advance_paid: number;
  control: string | null;
  steps: StayStep[];
  follow_up_default: string;
  bill: { lines: { label: string; amount: number }[]; advance: number; total: number; due: number };
}

export interface ClinicalRow {
  a: string;
  b: string;
  c: string | null;
  badge: string | null;
  tone: string;
}

export interface Admissible {
  code: string;
  name: string;
  age: number | null;
  sex: string | null;
}

export interface AdmissionBody {
  bed_id: number;
  patient: string;
  motif: string;
  practitioner_id: number;
  expected_days: number;
  advance: number;
}

export const BED_STYLE: Record<BedStatus, { icon: string; sub: (b: PlanBed) => string }> = {
  libre: { icon: 'add', sub: () => 'Admettre' },
  occupe: { icon: 'person', sub: (b) => `J${b.stay?.day} · ${b.stay?.doctor ?? ''}` },
  nettoyage: { icon: 'cleaning_services', sub: () => 'Toucher quand prêt' },
  reserve: { icon: 'event', sub: (b) => `Réservé · ${b.reserved?.note ?? ''}` },
  bloque: { icon: 'block', sub: (b) => b.block_reason ?? 'Maintenance' },
};

export const CLINICAL_TABS: { key: 'presc' | 'plan' | 'vitals' | 'exams' | 'admin'; label: string }[] = [
  { key: 'presc', label: 'Prescriptions' },
  { key: 'plan', label: 'Plan de soins' },
  { key: 'vitals', label: 'Constantes' },
  { key: 'exams', label: 'Examens' },
  { key: 'admin', label: 'Traitements administrés' },
];
