/**
 * Historique transversal d'un patient : réponse de `GET /api/patients/{code}/history`.
 * Chaque ligne est un RÉSUMÉ (type, date, statut, référence pour ouvrir l'écran du module) : le serveur n'y met jamais de valeur de résultat,
 * de compte rendu ni de montant autre que le reste dû ; les familles sont celles que la personne a le droit de lire.
 */
export type HistoryFamily =
  | 'rdv' | 'consultation' | 'analyses' | 'imagerie' | 'ordonnance' | 'facture' | 'sejour' | 'urgences' | 'bloc' | 'maternite' | 'domicile';

export type HistoryTone = 'ok' | 'warn' | 'info' | 'neutral';

export interface HistoryItem {
  key: string;
  family: HistoryFamily;
  /** Jour local `AAAA-MM-JJ` et heure `HH:MM` calculés par le serveur (pas de fuseau à deviner côté navigateur). */
  day: string;
  time: string;
  at: string;
  title: string;
  subtitle: string | null;
  status: string | null;
  tone: HistoryTone;
  /** Code ou identifiant utile pour ouvrir l'écran du module (jamais affiché). */
  ref: string | number | null;
  urgent?: boolean;
}

export interface HistoryFamilyInfo {
  key: HistoryFamily;
  label: string;
}

export interface HistoryPage {
  items: HistoryItem[];
  /** Curseur de la page suivante (plus ancienne), `null` à la fin. */
  next: string | null;
  families: HistoryFamilyInfo[];
}
