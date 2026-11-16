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
 * se replie sur la fiche rapide (consultation). Les écrans visés viennent de la référence envoyée par le serveur (`kind` + `ref`) : id du passage
 * d'urgences, code de la demande d'analyses, id d'une demande d'imagerie (avec son statut), code de la facture.
 */
export function flowAction(station: string, chip: Pick<FlowChip, 'patient_code' | 'ref'> & Partial<Pick<FlowChip, 'kind' | 'state'>>, can: (p: Permission) => boolean): FlowAction | null {
  const code = chip.patient_code;
  switch (station) {
    case 'urgences':
      return chip.ref && can(Permission.UrgencesVoir)
        ? { label: 'Ouvrir la visite', commands: ['/urgences/visite', chip.ref], title: 'Ouvrir la visite aux urgences (triage, soins, orientation)' }
        : null;
    case 'examens': {
      const ref = chip.ref;
      if (chip.kind === 'lab' && ref && can(Permission.LaboratoireVoir)) {
        return { label: can(Permission.LaboratoireModifier) ? 'Traiter' : 'Ouvrir', commands: ['/laboratoire/suivi'], queryParams: { demande: ref }, title: 'Ouvrir la demande d’analyses' };
      }
      if (chip.kind === 'imaging' && can(Permission.ImagerieVoir)) {
        const act = can(Permission.ImagerieModifier);
        // Même règle que la file du radiologue : « Demandé » se programme, « Compte rendu en cours » se rédige ; « Programmé » et « Réalisé »
        // modifient l'examen depuis la liste (jamais une écriture lancée par un simple clic) : on y arrive sans rien changer.
        if (ref && act && chip.state === 'Demandé') return { label: 'Programmer', commands: ['/imagerie/programmer', ref], title: 'Programmer cet examen d’imagerie' };
        if (ref && chip.state === 'Compte rendu en cours') return { label: act ? 'Rédiger' : 'Ouvrir', commands: ['/imagerie/compte-rendu', ref], title: 'Ouvrir le compte rendu d’imagerie' };
        return { label: act ? 'Traiter' : 'Ouvrir', commands: ['/imagerie/demandes'], title: 'Ouvrir les demandes d’imagerie' };
      }
      return null;
    }
    case 'caisse':
      return can(Permission.CaisseVoir)
        ? {
            label: can(Permission.CaisseCreer) ? 'Encaisser' : 'Ouvrir', commands: ['/caisse/jour'], title: chip.kind === 'invoice' ? 'Ouvrir la facture à encaisser' : 'Ouvrir la file « À encaisser »',
            // La file sélectionne la facture du patient quand on la connaît (`?facture=`).
            ...(chip.kind === 'invoice' && chip.ref ? { queryParams: { facture: chip.ref } } : {}),
          }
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
