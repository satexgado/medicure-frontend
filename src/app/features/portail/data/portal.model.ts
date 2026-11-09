export interface PortalUser {
  first_name: string;
  identity_verified: boolean;
  /** Accompagnant invité : n'agit que selon ses droits, jamais sur les résultats. */
  companion: boolean;
  rights: { appointments: boolean; bills: boolean };
  trusted_device?: boolean;
  locked?: boolean;
  idle_minutes?: number;
}

export interface PortalDevice {
  id: number;
  label: string;
  last_used: string | null;
  expires: string;
  current: boolean;
}

export interface PortalAppointment {
  id: number;
  date: string;
  time: string;
  practitioner_id: number;
  doctor: string;
  specialty: string;
  status: 'Confirmé' | 'En attente de confirmation' | 'Terminé' | 'Annulé' | 'Absent';
  can_change: boolean;
  locked: boolean;
}

export interface PortalHome extends PortalUser {
  next: PortalAppointment | null;
  unread_notifications: number;
}

export interface Specialty {
  name: string;
  icon: string;
}

export interface PortalDoctor {
  id: number;
  name: string;
  specialty: string;
}

export interface BookingDay {
  date: string;
  free: number;
}

export interface Relative {
  id: number;
  name: string;
  relation: string;
  age: number | null;
  confirmed: boolean;
}

export interface PortalProfile {
  nom_complet: string;
  phone: string;
  email: string | null;
  quartier: string | null;
  identity_verified: boolean;
  relatives: Relative[];
}

export interface PortalNotification {
  id: number;
  icon: string;
  text: string;
  when: string;
  read: boolean;
}

export interface PortalInfo {
  address: string;
  phone: string;
  hours: string;
  specialties: string;
  contacts: string;
}

export interface SignupForm {
  phone: string;
  password: string;
  nom: string;
  prenom: string;
  date_naissance: string;
}

/** Listes de choix des formulaires du portail, servies par `GET /portal/options` (config/portal.php). */
export interface PortalOptions {
  visit_motifs: string[];
  relations: string[];
}

/** Teinte du badge de statut d'un rendez-vous. */
export const STATUS_TONE: Record<string, string> = {
  Confirmé: 'success', 'En attente de confirmation': 'warning', Terminé: 'neutral', Annulé: 'neutral', Absent: 'neutral',
};
