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
  /** Référence de l'écran où agir : id du passage (urgences), code DEM-/IMG- (examens) ; sinon null. */
  ref: string | null;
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

/** « 12 min », « 1 h 05 ». */
export function minutesText(min: number): string {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
