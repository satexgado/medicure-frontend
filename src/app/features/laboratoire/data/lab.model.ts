export interface LabPatient {
  code: string;
  nom_complet: string;
}

export interface LabTube {
  label: string;
  color: string;
}

export interface LabCard {
  code: string;
  patient: LabPatient;
  tests: string[];
  presc: string;
  service: string;
  urgent: boolean;
  status: string;
  /** Rang dans le circuit : 0 Demande créée … 6 Transmis. */
  stage: number;
  critical: boolean;
  created: string;
  collected_at: string | null;
  received_at: string | null;
  tubes: LabTube[];
}

export type LabFlag = 'H' | 'B' | 'C' | null;

export interface LabResultRow {
  id: number;
  test: string;
  label: string;
  unit: string;
  value: string | null;
  comment: string | null;
  ref: string;
  flag: LabFlag;
  critical: boolean;
  previous: string | null;
  corrected: boolean;
  old_value: string | null;
  corrected_at: string | null;
}

export interface LabDetail extends LabCard {
  age_sexe: string;
  prescriber: { name: string; phone: string | null };
  editable: boolean;
  clinical_info: string | null;
  results: LabResultRow[];
}

export interface LabBoard {
  columns: { title: string; cards: LabCard[] }[];
  services: string[];
  prescribers: { id: number; name: string }[];
}

export interface LabCounts {
  collections: number;
  entry: number;
  validation: number;
  /** Premier élément de chaque file (nom, urgence) pour l'accueil. */
  first?: { collections: string | null; entry: string | null; validation: string | null };
}

export interface LabLabel {
  patient: string;
  code: string;
  tube: string;
  meta: string;
}

export interface LabReport {
  code: string;
  patient: LabPatient;
  age_sexe: string;
  presc: string;
  collected: string;
  validated: string;
  edited: string;
  signer: string;
  rows: { label: string; value: string; unit: string; ref: string; flag: LabFlag }[];
  notes: string[];
}

export interface ValidationOutcome {
  validated: string[];
  transmitted: string[];
  pending_call: string[];
  rejected: { code: string; reason: string }[];
}

/** Libellés des boutons d'action du tableau de suivi, par rang du circuit. */
export const BOARD_ACTIONS: Record<number, string> = { 0: 'Prélever', 1: 'Réceptionner', 2: 'Saisir', 3: 'Saisir', 4: 'Valider', 5: 'Transmettre' };
