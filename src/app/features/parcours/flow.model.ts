import { durationText } from '../../core/utils/time.util';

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
  /** « Appel en salle » : numéro du jour du patient (« 042 ») ; null tant qu'il n'en a pas. */
  ticket: string | null;
  /** Heure du dernier appel à cette station (HH:MM) ; null s'il n'a pas été appelé. */
  called_at: string | null;
}

export interface FlowLane {
  key: string;
  label: string;
  delay: number | null;
  /** La personne peut AGIR à cette station : « mes voies », ouvertes en grand. */
  mine: boolean;
  /** La personne peut appeler un numéro vers cette étape (écran de la salle d'attente). */
  callable: boolean;
  count: number;
  /** Minutes du patient qui attend depuis le plus longtemps. */
  oldest: number;
  late: number;
  /** Passages plus anciens que le plafond des Règles : oubli probable, hors du goulot. */
  stale: number;
  chips: FlowChip[];
}

export interface FlowBoard {
  generated_at: string;
  lanes: FlowLane[];
  bottleneck: { key: string; label: string; average: number; delay: number } | null;
  /** Plafond (minutes) au-delà duquel un passage est « ancien ». */
  stale_minutes?: number;
  /** « Suivant » : la personne a un poste où enchaîner (le bouton existe, même quand la file est vide). */
  next_on: boolean;
  /** Sa file, dans l'ordre décidé par le serveur (`PatientFlow::queue`) : l'interface ne trie rien. */
  next: FlowNext[];
  /** Nombre de patients de MON poste (la file complète ; `next` n'en porte que les premiers). */
  next_total?: number;
}

/** Une entrée de « Suivant » : la pastille du tableau et sa station. */
export interface FlowNext extends FlowChip {
  station: string;
  station_label: string;
}

/** Étape du ruban de la fiche rapide (`parcours` de `PatientSummary`). */
export interface JourneyStep {
  key: string;
  label: string;
  state: 'active' | 'done';
  since: string | null;
}

/** « 12 min », « 1 h 05 », « 3 j 4 h » : la durée commune de l'application (`core/utils/time.util`). */
export const minutesText = durationText;

/** Au-delà de ce nombre de minutes, une pastille d'urgences est probablement un passage à clôturer. */
export const STALE_MINUTES = 1440;
