import { Sexe } from './patient.model';

/** « Femme », « Homme » ou « Non renseigné » (dossier ouvert depuis le portail, sexe complété au guichet). */
export function sexLabel(sexe: Sexe): string {
  return sexe === 'F' ? 'Femme' : sexe === 'M' ? 'Homme' : 'Non renseigné';
}
