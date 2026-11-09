export interface RoleRef {
  id: number;
  name: string;
  requires_mfa?: boolean;
}

export interface AdminUser {
  id: number;
  name: string;
  fonction: string | null;
  login: string;
  service: string | null;
  tel: string | null;
  roles: RoleRef[];
  mfa: boolean;
  mfa_required: boolean;
  active: boolean;
  must_change_password: boolean;
}

export interface UsersResponse {
  active_count: number;
  users: AdminUser[];
  roles: RoleRef[];
}

export interface UserForm {
  name: string;
  login: string;
  fonction: string;
  service: string;
  tel: string;
  roles: number[];
  mfa: boolean;
}

export type Action = 'voir' | 'creer' | 'modifier' | 'valider' | 'exporter';
export const ACTIONS: { key: Action; label: string }[] = [
  { key: 'voir', label: 'Voir' }, { key: 'creer', label: 'Créer' }, { key: 'modifier', label: 'Modifier' }, { key: 'valider', label: 'Valider' }, { key: 'exporter', label: 'Exporter' },
];

export interface MatrixRow {
  module: string;
  label: string;
  locked: boolean;
  cells: Record<Action, boolean>;
}

export interface RoleView {
  id: number;
  name: string;
  description: string | null;
  requires_mfa: boolean;
  full_access: boolean;
  is_administrative: boolean;
  users: number;
  matrix: MatrixRow[];
}

export interface AuditRow {
  id: number;
  date: string;
  time: string;
  who: string;
  role: string | null;
  action: string;
  patient: string | null;
  what: string;
  poste: string | null;
}

export interface Page<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
}

export interface AuditFilters {
  q: string;
  kind: string;
}

export interface SettingsData {
  hours: string;
  slot_choices: number[];
  practitioners: { id: number; name: string; specialty: string; slot_minutes: number; hours: PractitionerHour[] }[];
  absences: { who: string; when: string; why: string }[];
  tariffs: { id: number; code: string; category: string; label: string; price: number }[];
  coverage: { id: number; name: string; type: string; rate_percent: number; valid_until: string }[];
  templates: { key: string; name: string; body: string }[];
  variables: string[];
}

export const AUDIT_KINDS = ['Toutes', 'Consultation', 'Création', 'Modification', 'Validation', 'Export'];
export const KIND_TONE: Record<string, string> = { Consultation: 'info', Création: 'primary', Modification: 'warning', Validation: 'success', Export: 'ocre' };

export interface PractitionerHour {
  weekday: number;
  start: string;
  end: string;
}

/** Règle modifiable (liste blanche du serveur) : entier ou plage de normes. */
export interface RuleRow {
  key: string;
  group: string;
  label: string;
  type: 'int' | 'range';
  unit: string;
  min: number;
  max: number;
  open_max?: boolean;
  value: number | (number | null)[];
  default: number | (number | null)[];
  edited: boolean;
}
