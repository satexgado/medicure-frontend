/**
 * « Parcours » : réponse de `GET /api/flow`. Le serveur ne renvoie que les couloirs que la personne a le droit de voir et une identité réduite
 * (jamais téléphone, motif médical, résultat, montant) ; l'interface n'invente aucune règle, elle montre ce qu'elle reçoit.
 */
export interface FlowChip {
  /** Absent pour une identité inconnue (urgences) : pas de fiche à ouvrir. */
  patient_code: string | null;
  /** « KONÉ A. » */
  name: string;
  sex: string | null;
  age: number | null;
  /** Heure d'entrée à la station (HH:MM). */
  since: string;
  minutes: number;
  /** Au-delà du délai de la station (ou du niveau, aux urgences). */
  late: boolean;
  /** Un mot : « constantes », « analyses », « règlement », « niveau 2 »… */
  hint: string | null;
  /** Ce que désigne `ref` : passage d'urgences, demande d'analyses (code DEM-), demande d'imagerie (id), facture (code FAC-) ; null sinon. */
  kind: 'visit' | 'lab' | 'imaging' | 'invoice' | null;
  /** Référence de l'écran où agir (voir `kind`) ; null quand il n'y en a pas (ex. acte pas encore facturé). */
  ref: string | null;
  /** Statut de la demande d'imagerie (« Demandé », « Programmé »… : choisit l'étape à ouvrir) ; null pour les autres. */
  state: string | null;
}

export interface FlowLane {
  key: string;
  label: string;
  delay: number | null;
  /** La personne peut AGIR à cette station : « mes voies », ouvertes en grand. */
  mine: boolean;
  count: number;
  /** Minutes du patient qui attend depuis le plus longtemps. */
  oldest: number;
  late: number;
  chips: FlowChip[];
}

export interface FlowBoard {
  generated_at: string;
  lanes: FlowLane[];
  bottleneck: { key: string; label: string; average: number; delay: number } | null;
}

/** Étape du ruban de la fiche rapide (`parcours` de `PatientSummary`). */
export interface JourneyStep {
  key: string;
  label: string;
  state: 'active' | 'done';
  since: string | null;
}

/** « 12 min », « 1 h 05 », « 3 j 4 h » (au-delà de 24 h : un passage oublié, pas une attente). */
export function minutesText(min: number): string {
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
  return `${Math.floor(min / 1440)} j ${Math.floor((min % 1440) / 60)} h`;
}

/** Au-delà de ce nombre de minutes, une pastille d'urgences est probablement un passage à clôturer. */
export const STALE_MINUTES = 1440;
