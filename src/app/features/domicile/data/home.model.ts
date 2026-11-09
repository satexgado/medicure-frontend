export type VisitStatus = 'Nouvelle' | 'À valider' | 'Affectée' | 'En route' | 'Réalisée' | 'Annulée';
export type VisitFilter = 'Tous' | VisitStatus;

export interface VisitZoneRef {
  id: number;
  name: string;
  color: string;
  delay: string;
}

export interface VisitRow {
  id: number;
  patient: { code: string; nom_complet: string; phone: string };
  has_portal: boolean;
  motif: string;
  address: string;
  landmark: string | null;
  gps_shared: boolean;
  channel: 'Portail' | 'Téléphone';
  received_at: string;
  distance_km: number | null;
  zone: VisitZoneRef | null;
  fee: number | null;
  status: VisitStatus;
  staff: { id: number; name: string } | null;
  route_order: number | null;
  eta: { from: string; to: string } | null;
  refuse_reason: string | null;
  needs_call: boolean;
}

export interface VisitQueue {
  counts: Record<VisitFilter, number>;
  requests: VisitRow[];
  refuse_reasons: string[];
}

export interface HomeZone {
  id: number;
  name: string;
  neighborhoods: string;
  fee: number;
  delay: string;
  manual_validation: boolean;
  is_fallback: boolean;
  color: string;
}

export interface TourStop {
  id: number;
  patient: string;
  address: string;
  order: number | null;
  eta: string | null;
  status: VisitStatus;
}

export interface HomeStaff {
  id: number;
  name: string;
  role: string;
  count: number;
  tour: TourStop[];
}

/** Créneau annoncé pour le n-ième passage d'une tournée (calculé par le serveur). */
export interface TourSlot {
  from: string;
  to: string;
  eta: string;
}

export const VISIT_FILTERS: VisitFilter[] = ['Tous', 'Nouvelle', 'À valider', 'Affectée', 'En route', 'Réalisée', 'Annulée'];

/** Ton du badge de statut (maquette). */
export const STATUS_TONE: Record<VisitStatus, string> = {
  Nouvelle: 'warning',
  'À valider': 'danger',
  Affectée: 'primary',
  'En route': 'info',
  Réalisée: 'success',
  Annulée: '',
};
