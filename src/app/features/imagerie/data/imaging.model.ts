/** Filtre de la file : un statut, « Tous », ou « À traiter » (ni validé ni annulé). */
export type ImagingFilter = ImagingStatus | 'Tous' | 'À traiter';
export type ImagingStatus = 'Demandé' | 'Programmé' | 'Réalisé' | 'Compte rendu en cours' | 'Validé' | 'Annulé';
export type DeviceCode = 'radio' | 'echo' | 'scan';

/** Couleurs de statut (fond, texte) : une seule définition pour la file, l'en-tête et la vue du prescripteur. */
export const IMAGING_TONE: Record<ImagingStatus, { bg: string; fg: string }> = {
  Demandé: { bg: 'var(--color-sunken)', fg: 'var(--color-text-secondary)' },
  Programmé: { bg: 'var(--color-info-tint)', fg: 'var(--color-info-text)' },
  Réalisé: { bg: 'var(--color-warning-tint)', fg: 'var(--color-warning-text)' },
  'Compte rendu en cours': { bg: 'var(--color-warning-tint)', fg: 'var(--color-warning-text)' },
  Validé: { bg: 'var(--color-success-tint)', fg: 'var(--color-success-text)' },
  Annulé: { bg: 'var(--color-danger-tint)', fg: 'var(--color-danger-text)' },
};

export interface ImagingOptions {
  statuses: ImagingStatus[];
  devices: { code: DeviceCode; name: string; room: string | null; equipped: boolean; sub: string }[];
  exams: { id: number; label: string; device: DeviceCode | null }[];
  prescribers: { id: number; name: string }[];
  report_models: { name: string; device: DeviceCode; findings: string; conclusion: string }[];
  preparations: Record<DeviceCode, string>;
  max_images: number;
}

export interface QueueRow {
  id: number;
  code: string;
  patient: string;
  patient_code: string;
  sub: string;
  exam: string;
  urgent: boolean;
  prescriber: string | null;
  slot: string;
  status: ImagingStatus;
  device: DeviceCode;
  device_name: string;
  patient_notified: boolean;
  /** Faux pour un appareil non équipé (scanner) : pas de programmation, orientation externe. */
  schedulable?: boolean;
}

export interface QueuePage {
  data: QueueRow[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface ImagingRequestView extends QueueRow {
  patient_code: string;
  clinical: string | null;
  preparation: string | null;
  scheduled_at: string | null;
  performed: { by: string; at: string } | null;
  report: { model: string | null; findings: string; conclusion: string } | null;
  validated: { by: string; at: string } | null;
  images: { id: number; name: string }[];
  image_count: number | null;
  corrected_at: string | null;
  corrections: { reason: string; by: string; at: string; previous_findings: string; previous_conclusion: string }[];
  cancel_reason: string | null;
}

export interface PatientHit {
  code: string;
  name: string;
  age: number | null;
  sex: string;
}

export interface PrescriberRow {
  id: number;
  code: string;
  exam: string;
  status: ImagingStatus;
  slot: string;
  prescriber: string | null;
  meta: string;
  urgent: boolean;
  conclusion: string | null;
  validated: { by: string; at: string } | null;
  image_count: number | null;
}

export interface NewRequestBody {
  patient: string;
  tariff_id: number;
  practitioner_id: number;
  urgent: boolean;
  clinical: string | null;
  origin: string | null;
  /** Consultation d'où part la demande (compteur d'onglet, récapitulatif de clôture). */
  consultation_id?: number | null;
}
