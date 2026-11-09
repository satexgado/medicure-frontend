export type ImagingStatus = 'Demandé' | 'Programmé' | 'Réalisé' | 'Compte rendu en cours' | 'Validé' | 'Annulé';
export type DeviceCode = 'radio' | 'echo' | 'scan';

/** Couleurs de statut (fond, texte) : une seule définition pour la file, l'en-tête et la vue du prescripteur. */
export const IMAGING_TONE: Record<ImagingStatus, { bg: string; fg: string }> = {
  Demandé: { bg: '#EEF0EE', fg: '#3E4744' },
  Programmé: { bg: '#E4ECF7', fg: '#1B5396' },
  Réalisé: { bg: '#F7EDDD', fg: '#7A4E10' },
  'Compte rendu en cours': { bg: '#FCEFD8', fg: '#8A5200' },
  Validé: { bg: '#E2F1E7', fg: '#1F6B3F' },
  Annulé: { bg: '#F6E1E1', fg: '#8E2A2A' },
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
  sub: string;
  exam: string;
  urgent: boolean;
  prescriber: string | null;
  slot: string;
  status: ImagingStatus;
  device: DeviceCode;
  device_name: string;
  patient_notified: boolean;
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
}
