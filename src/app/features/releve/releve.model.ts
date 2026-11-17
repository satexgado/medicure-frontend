/** « Relève » : ce que le serveur renvoie (`GET /api/handover`). Une section absente de la carte = la personne n'a pas le droit de la lire. */

export type HandoverTone = 'red' | 'amber' | 'info' | 'none';

export interface HandoverFlag {
  key: string;
  label: string;
  tone: HandoverTone;
}

export interface HandoverWindow {
  key: string;
  label: string;
  /** Début de la fenêtre (ISO). */
  since: string;
}

export interface CareLine {
  time: string;
  day: string;
  acte: string | null;
  reason?: string | null;
  by?: string | null;
  late_minutes?: number;
  to?: string | null;
}

export interface CareList {
  total: number;
  items: CareLine[];
}

export interface CareSection {
  done: number;
  missed: CareList;
  postponed: CareList;
  overdue: CareList;
  next: CareList;
  orders: { total: number; items: { type: string; detail: string; stopped: boolean }[] };
}

export interface VitalsSection {
  count: number;
  abnormal: number;
  latest: { at: string; by: string | null; items: { label: string; text: string; flag: boolean }[]; flags: string[] } | null;
  last_at: string | null;
  stale: boolean;
}

export interface NotesSection {
  total: number;
  items: { at: string; by: string; team: string; cible: string; text: string }[];
}

export interface ResultsSection {
  labs: { code: string; urgent: boolean; at: string; labels: string[]; more: number }[];
  imaging: { exam: string; at: string }[];
  critical: { label: string; at: string | null; acknowledged: boolean }[];
}

export interface OrdersSection {
  new: { total: number; items: string[] };
  changes: { kind: string; line: string; by: string | null; at: string; text: string }[];
  changes_total: number;
}

export interface MovesSection {
  moves: { kind: string; from: string | null; to: string | null; reason: string | null; at: string }[];
  admitted: { at: string } | null;
  discharge_due: boolean;
  missing_steps: number;
}

export interface HandoverCard {
  /** `p<patient>` ou `v<passage>` (identité inconnue aux urgences) : la clé du « relevé ». */
  key: string;
  kind: 'stay' | 'er';
  code: string | null;
  name: string;
  sex: string | null;
  age: number | string | null;
  place: { label: string; service: string | null; room: string | null };
  motif: string | null;
  doctor: string | null;
  day: number | null;
  stay_code: string | null;
  er?: { code: string; level: number | null; level_label: string | null; status: string; arrived: string; arrived_at: string; elapsed: number; overdue: boolean; visit: number };
  allergies?: { substance: string; new: boolean }[];
  soins?: CareSection;
  constantes?: VitalsSection;
  transmissions?: NotesSection;
  resultats?: ResultsSection;
  prescriptions?: OrdersSection;
  mouvements?: MovesSection;
  flags: HandoverFlag[];
  attention: HandoverTone;
  changed_at: string | null;
  reviewed: boolean;
  reviewed_at: string | null;
}

export interface HandoverBoard {
  since: string;
  window: string;
  windows: HandoverWindow[];
  scope: 'mine' | 'all';
  can_mine: boolean;
  sections: string[];
  summary: { patients: number; to_review: number; red: number; amber: number; quiet: number };
  last_handover: { at: string; patients: number } | null;
  patients: HandoverCard[];
  generated_at: string;
}
