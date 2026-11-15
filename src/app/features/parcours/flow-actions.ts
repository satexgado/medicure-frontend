import { Permission } from '../../core/models/auth/permission.enum';
import { FlowChip } from './flow.model';

/** Où mène une pastille : l'écran où l'on AGIT à cette étape (le Parcours montre qui attend, il oriente vers quoi faire). */
export interface FlowAction {
  /** Verbe court écrit sur la pastille d'une voie « à moi » (« Encaisser », « Délivrer »…). */
  label: string;
  commands: string[];
  queryParams?: Record<string, string>;
  /** Infobulle complète. */
  title: string;
}

/**
 * UNE seule table « étape → écran d'action », lue par la page Parcours et par le bloc « À votre poste » de l'accueil.
 * Une action n'est proposée que si la personne peut au moins LIRE l'écran visé (le serveur reste juge) ; sinon `null` et l'interface
 * se replie sur la fiche rapide (consultation). Les écrans visés viennent de la référence envoyée par le serveur (`ref`) : id du passage
 * d'urgences, code de la demande d'analyses ou d'imagerie.
 */
export function flowAction(station: string, chip: Pick<FlowChip, 'patient_code' | 'ref'>, can: (p: Permission) => boolean): FlowAction | null {
  const code = chip.patient_code;
  switch (station) {
    case 'urgences':
      return chip.ref && can(Permission.UrgencesVoir)
        ? { label: 'Ouvrir la visite', commands: ['/urgences/visite', chip.ref], title: 'Ouvrir la visite aux urgences (triage, soins, orientation)' }
        : null;
    case 'examens': {
      const ref = chip.ref;
      if (ref?.startsWith('DEM-') && can(Permission.LaboratoireVoir)) {
        return { label: can(Permission.LaboratoireModifier) ? 'Traiter' : 'Ouvrir', commands: ['/laboratoire/suivi'], queryParams: { demande: ref }, title: 'Ouvrir la demande d’analyses' };
      }
      if (ref?.startsWith('IMG-') && can(Permission.ImagerieVoir)) {
        return { label: can(Permission.ImagerieModifier) ? 'Traiter' : 'Ouvrir', commands: ['/imagerie/demandes'], title: 'Ouvrir les demandes d’imagerie' };
      }
      return null;
    }
    case 'caisse':
      return can(Permission.CaisseVoir)
        ? { label: can(Permission.CaisseCreer) ? 'Encaisser' : 'Ouvrir', commands: ['/caisse/jour'], title: 'Ouvrir la file « À encaisser »' }
        : null;
    case 'pharmacie':
      return can(Permission.PharmacieVoir)
        ? { label: can(Permission.PharmacieCreer) ? 'Délivrer' : 'Ouvrir', commands: ['/pharmacie/dispensation'], title: 'Ouvrir la dispensation' }
        : null;
    case 'attente':
    case 'consultation':
      return code && can(Permission.DossierMedicalVoir)
        ? { label: 'Dossier', commands: ['/medecin/patient', code], title: 'Ouvrir le dossier médical' }
        : null;
    case 'accueil':
      return code && (can(Permission.DossierMedicalVoir) || can(Permission.PrescriptionsSoinsVoir))
        ? {
            label: can(Permission.DossierMedicalModifier) ? 'Constantes' : 'Soins',
            commands: ['/infirmier/patient', code], queryParams: { onglet: 'constantes', from: 'parcours' }, title: 'Ouvrir l’écran de soins (constantes)',
          }
        : null;
    default:
      return null; // « Sortis récemment » : rien à faire, la fiche rapide suffit.
  }
}
