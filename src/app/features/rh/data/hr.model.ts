/** Ressources humaines : formes JSON du serveur. Les règles (conflits, blocages, honoraires) sont calculées côté serveur, jamais ici. */

export type CredentialState = 'ok' | 'soon' | 'expired';
export type CredentialBlock = 'all' | 'garde' | 'none';
export type ShiftCode = '' | 'C' | 'G' | 'V' | 'A';
export type AbsenceStatus = 'En attente' | 'Validée' | 'Refusée';

export interface HrOptions {
  statuses: string[];
  absence_types: string[];
  blocks: Record<CredentialBlock, string>;
  shift_codes: Record<string, string>;
  guard_fee: number;
  /** Types d'habilitation proposés en suggestion (Référentiels → Listes) ; le libellé reste libre. */
  credential_types: string[];
  staff: { id: number; name: string }[];
}

export interface Credential {
  id: number;
  label: string;
  valid_until: string | null;
  state: CredentialState;
  blocks: CredentialBlock;
  until: string;
}

export interface StaffRow {
  id: number;
  name: string;
  function: string;
  service: string;
  status: string;
  planned: boolean;
  has_agenda: boolean;
  credential_state: CredentialState;
  credentials: Credential[];
}

export interface StaffBody {
  name: string;
  function: string;
  service: string;
  status: string;
  planned: boolean;
}

export interface PlanningDay {
  day: string;
  label: string;
  weekend: boolean;
  past: boolean;
}

export interface PlanningCell {
  code: ShiftCode;
  conflict: boolean;
}

export interface PlanningStaff {
  id: number;
  name: string;
  cells: PlanningCell[];
}

export interface Planning {
  month: string;
  label: string;
  days: PlanningDay[];
  staff: PlanningStaff[];
  codes: { code: Exclude<ShiftCode, ''>; label: string }[];
  conflicts: string[];
  published: { at: string; by: string } | null;
}

export interface AbsenceRow {
  id: number;
  who: string;
  type: string;
  asked: string;
  when: string;
  status: AbsenceStatus;
  decided_by: string | null;
  impact: number;
  has_agenda: boolean;
}

export interface MyAbsence {
  id: number;
  type: string;
  status: AbsenceStatus;
  asked: string;
  when: string;
}

export interface AbsenceBody {
  staff_id: number;
  type: string;
  starts_on: string;
  ends_on: string;
}

export interface FeeRow {
  staff_id: number;
  name: string;
  specialty: string;
  status: string;
  salaried: boolean;
  acts: number;
  revenue: number;
  percent: number;
  guards: number;
  guard_fee: number;
  share: number;
  fee: number;
}

export interface FeeReport {
  month: string;
  label: string;
  rows: FeeRow[];
  total: number;
  guard_fee: number;
}
