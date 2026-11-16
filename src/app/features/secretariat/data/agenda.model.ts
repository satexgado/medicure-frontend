export type AppointmentStatus = 'Prévu' | 'Arrivé' | 'En attente' | 'En consultation' | 'Terminé' | 'Absent' | 'Annulé';

/** Listes de choix de la prise de rendez-vous, servies par `GET /agenda/options` (config/agenda.php : l'interface n'en garde aucune copie). */
export interface AgendaOptions {
  durations: number[];
  types: string[];
  canals: string[];
  cancel_reasons: string[];
}
/** Statuts à partir desquels le secrétariat ne déplace ni n'annule plus (miroir de config/agenda.php). */
export const LOCKED_STATUSES: AppointmentStatus[] = ['En consultation', 'Terminé', 'Annulé'];

export interface Practitioner {
  id: number;
  name: string;
  short_name: string;
  specialty: string;
  /** Créneau du médecin (réglé dans Administration) : durée proposée par défaut à la prise de rendez-vous. */
  slot_minutes: number;
}

export interface PatientRef {
  code: string;
  nom_complet: string;
  age: number | null;
  telephone: string;
  compte_portail: boolean;
}

export interface Appointment {
  id: number;
  patient: PatientRef;
  practitioner: { id: number; name: string; short_name: string };
  date: string;
  start: string;
  end: string;
  duration: number;
  motif: string;
  type: string;
  canal: string;
  status: AppointmentStatus;
  priority: boolean;
  arrived_at: string | null;
  wait_minutes: number | null;
  /** Numéro du jour du patient (« 042 »), une fois arrivé : c'est lui qu'on appelle en salle d'attente. */
  ticket: string | null;
  late_minutes: number;
  cancel_reason: string | null;
  /** Demande venue du portail, pas encore confirmée par le secrétariat. */
  to_confirm: boolean;
}

export interface ScheduleBlock {
  id: number;
  practitioner_id: number;
  date: string;
  start: string;
  end: string;
  label: string;
}

export interface AgendaResponse {
  now: { date: string; time: string };
  hours: { start: string; end: string };
  step: number;
  appointments: Appointment[];
  blocks: ScheduleBlock[];
}

export interface WaitingEntry {
  id: number;
  patient: { code: string; nom_complet: string; telephone: string; compte_portail: boolean };
  practitioner_id: number | null;
  want: string;
  dispo: string;
  since: string;
}

export interface FreedSlot {
  id: number;
  practitioner: { id: number; short_name: string };
  date: string;
  start: string;
  duration: number;
  match: WaitingEntry | null;
}

export type CallKind = 'change' | 'reminder';
export type CallView = 'todo' | 'later' | 'done';

/** Une ligne du poste d'appels (« À prévenir ») : ce qu'il faut annoncer, au sujet de quel rendez-vous, et où en est l'appel. */
export interface CallBack {
  id: number;
  kind: CallKind;
  patient: { code: string; nom_complet: string; telephone: string | null };
  what: string;
  reason: string;
  appointment: { date: string; time: string; doctor: string | null; in_minutes: number; urgent: boolean } | null;
  attempts: number;
  last_attempt_at: string | null;
  retry_at: string | null;
  done: boolean;
  done_at: string | null;
  outcome: string | null;
}

export interface CallCounts {
  ready: number;
  change: number;
  reminder: number;
  later: number;
  past: number;
  done: number;
  first: string | null;
}

export interface CallOutcome {
  key: string;
  label: string;
  closes: boolean;
}

export interface CallPage {
  rows: CallBack[];
  meta: { total: number; page: number; per_page: number; last_page: number };
  counts: CallCounts;
  outcomes: CallOutcome[];
}

export interface CallResult {
  row: CallBack;
  counts: CallCounts;
}

export interface BookingPayload {
  patient: string;
  practitioner_id: number;
  date: string;
  time: string;
  duration: number;
  type: string;
  canal: string;
  motif: string;
  freed_slot_id?: number;
}

export interface Availability {
  slots: string[];
  conflict: string | null;
}
