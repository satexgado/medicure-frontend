export type FieldStatus = 'Affectée' | 'En route' | 'Sur place' | 'Réalisée';

export interface FieldQuote {
  code: string;
  total: number;
  coverage: number;
  due: number;
  paid: number;
  coverage_label: string | null;
}

export interface FieldVisit {
  id: number;
  n: number;
  eta: string | null;
  patient: { code: string; name: string; age: number | null; sex: string | null; phone: string };
  allergies: string[];
  address: string;
  landmark: string | null;
  motif: string;
  status: FieldStatus;
  zone: string | null;
  fee: number | null;
  suggested_acts: string[];
  /** Couverture valable du patient : la part à payer n'est connue qu'après l'envoi de la fiche. */
  coverage_label: string | null;
  quote: FieldQuote | null;
  payment: { status: string; mode: string; amount: number } | null;
  report_done: boolean;
  /** Saisie gardée sur le téléphone, pas encore envoyée. */
  unsynced?: boolean;
  /** Total brut estimé hors ligne (la couverture n'est connue qu'après l'envoi). */
  estimate?: number;
}

export interface FieldAct {
  code: string;
  label: string;
  price: number;
}

export interface FieldMode {
  label: string;
  kind: 'cash' | 'mobile';
}

export interface FieldTour {
  staff: { name: string; role: string };
  visits: FieldVisit[];
  acts: FieldAct[];
  modes: FieldMode[];
}

/** Fiche en cours de saisie pour une visite (jamais envoyée tant que le soignant n'a pas terminé). */
export interface FieldDraft {
  vitals: { ta: string; fc: string; t: string; spo: string };
  acts: string[];
  observations: string;
  prescription: string;
  photo: string | null;
  signature: string | null;
}

export const emptyDraft = (acts: string[] = []): FieldDraft => ({ vitals: { ta: '', fc: '', t: '', spo: '' }, acts, observations: '', prescription: '', photo: null, signature: null });
