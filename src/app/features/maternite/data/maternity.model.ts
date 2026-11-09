export interface MaternityOptions {
  rooms: string[];
  blood_groups: string[];
  visit_types: string[];
  risk_levels: string[];
  birth_modes: string[];
  deliveries: string[];
  complications: string[];
  sexes: Record<string, string>;
  apgar_minutes: number[];
  apgar_alert_below: number;
  care: string[];
  bleeding: string[];
  uterus: string[];
  baby_colors: string[];
  bleeding_alert: string;
  uterus_alert: string;
  cesarean_mode: string;
  limits: Record<string, [number, number]>;
}

export interface BoardRow {
  id: number;
  name: string;
  code: string;
  sub: string;
  stage: string;
  detail: string;
  active_labor: boolean;
  tab: 'suivi' | 'salle' | 'nouveau-ne';
}

export interface Board {
  labor: BoardRow[];
  prenatal: BoardRow[];
  postpartum: BoardRow[];
}

export interface PatientHit {
  code: string;
  name: string;
  age: number | null;
  sex: string;
}

export interface ChartPoint {
  h: number;
  dilation: number;
  time: string;
  behind_alert: boolean;
  past_action: boolean;
}

export interface LaborView {
  id: number;
  room: string;
  status: string;
  admitted: string;
  stage: string;
  phase: 'attente' | 'latence' | 'active';
  chart: { hours_shown: number; max_cm: number; start: string; alert: [number, number][]; action: [number, number][]; points: ChartPoint[] } | null;
  alert: string | null;
  action_crossed: boolean;
  rows: { time: string; dilation: number; descent: number | null; fhr: number; fhr_alert: boolean; contractions: number | null; mother: string }[];
}

export interface BirthView {
  id: number;
  mode: string;
  delivery: string;
  complication: string;
  date: string;
  time: string;
  team: string;
  sex: string;
  sex_label: string;
  surgery: { code: string; label: string } | null;
  discharge_planned: string | null;
}

export interface NewbornView {
  apgar: Record<string, number | null>;
  biometry: { weight_g: number | null; height_cm: number | null; head_cm: number | null };
  care: { label: string; done: boolean; by: string | null; at: string | null }[];
  vaccines: string[];
}

export interface PostpartumView {
  rows: { time: string; mother_bp: string; bleeding: string; uterus: string; baby_temp: number; feeding: string; baby_color: string; bleeding_alert: boolean; uterus_alert: boolean }[];
  plan: string;
  next_due: string;
  overdue: boolean;
  alert: string | null;
  discharge_planned: string | null;
}

export interface PairCard {
  icon: string;
  name: string;
  sub: string;
  rows: { k: string; v: string }[];
}

export interface PregnancyFile {
  id: number;
  status: 'En cours' | 'Accouchée';
  stage: 'Suivi prénatal' | 'Salle de naissance' | 'Post-partum';
  mother: { name: string; code: string; age: number | null; gp: string; term: string; blood_group: string | null; due: string };
  baby: { code: string; name: string } | null;
  follow: {
    next_visit: string | null;
    visits: { id: number; date: string; term: string; text: string; type: string }[];
    risks: { id: number | null; text: string; level: 'danger' | 'warning'; source: 'dossier' | 'saisi' }[];
  };
  labor: LaborView | null;
  birth: BirthView | null;
  newborn: NewbornView | null;
  postpartum: PostpartumView | null;
  pair: { mother: PairCard; baby: PairCard } | null;
}

export interface OpenBody {
  patient: string;
  due_on: string;
  gravida: number;
  para: number;
  blood_group: string | null;
}

export interface ExamBody {
  dilation: number;
  fhr: number;
  descent: number | null;
  contractions: number | null;
  bp: string | null;
  temp: number | null;
}

export interface BirthBody {
  mode: string;
  delivery: string;
  complication: string;
  born_at: string;
  team: string;
  baby_sex: string;
}

export interface CheckBody {
  mother_bp: string;
  bleeding: string;
  uterus: string;
  baby_temp: number;
  feeding: string | null;
  baby_color: string;
}
