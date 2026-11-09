export type Sexe = 'F' | 'M' | null;
export type CouvertureType = 'Aucune' | 'Mutuelle' | 'Assurance' | 'Convention';

export interface Couverture {
  type: CouvertureType;
  organisme: string | null;
  numero_adherent: string | null;
  part: number | null;
  valide_jusqu_au: string | null;
}

/** Données ADMINISTRATIVES d'un patient (aucune donnée médicale). */
export interface Patient {
  code: string;
  nom: string;
  prenoms: string;
  nom_complet: string;
  sexe: Sexe;
  date_naissance: string | null;
  age: number | null;
  age_estime: boolean;
  telephone: string;
  quartier: string | null;
  repere: string | null;
  urgence_nom: string | null;
  urgence_tel: string | null;
  couverture: Couverture;
  derniere_visite: string | null;
  compte_portail: boolean;
  /** Dossier ouvert depuis le portail : l'identité se vérifie au guichet. */
  identite_verifiee: boolean;
  inscrit_via: 'guichet' | 'portail';
  created_at: string | null;
  redirected_from: string | null;
}

export interface PatientForm {
  nom: string;
  prenoms: string;
  sexe: Sexe;
  date_naissance: string | null;
  age_estime: number | null;
  telephone: string;
  quartier: string;
  repere: string;
  urgence_nom: string;
  urgence_tel: string;
  couverture_type: CouvertureType;
  organisme: string;
  numero_adherent: string;
  duplicate_decision?: 'nouveau_patient';
}

/** Ligne de l'onglet « Rendez-vous » de la fiche : champs administratifs uniquement. */
export interface PatientAppointment {
  id: number;
  date: string;
  start: string;
  practitioner: string;
  motif: string;
  status: 'Prévu' | 'Arrivé' | 'En attente' | 'En consultation' | 'Terminé' | 'Absent' | 'Annulé';
}

export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}

export interface HistoryEntry {
  kind: string;
  message: string;
  created_at: string;
  user_name: string | null;
}

export interface DuplicateReport {
  id: number;
  reason: string | null;
  reported_by: string | null;
  reported_at: string;
  kept: Patient;
  merged: Patient;
  history: HistoryEntry[];
}

/** Valeur gardée par groupe de champs lors d'une fusion (A = dossier conservé, B = dossier rattaché). */
export type MergePicks = Record<string, 'A' | 'B'>;

/** Accompagnant invité par le patient depuis son portail, vu du guichet. */
export interface DeskCompanion {
  id: number;
  name: string;
  relation: string;
  phone: string | null;
  status: 'En attente' | 'Actif';
  rights: { appointments: boolean; bills: boolean };
  confirmed_at: string | null;
  activated: boolean;
}
