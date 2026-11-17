import { Permission } from '../../core/models/auth/permission.enum';

export type PatientViewKey = 'historique' | 'admin' | 'medical' | 'soins';

export interface PatientViewTab {
  key: PatientViewKey;
  label: string;
  icon: string;
  commands: string[];
}

/** Droits qui ouvrent le dossier d'un patient (les mêmes que la fiche rapide et la recherche : le serveur reste juge, famille par famille). */
export const PATIENT_ENTRY: Permission[] = [
  Permission.DossierAdminVoir, Permission.DossierMedicalVoir, Permission.AgendaVoir, Permission.CaisseVoir, Permission.LaboratoireVoir,
  Permission.PharmacieVoir, Permission.HospitalisationVoir, Permission.UrgencesVoir, Permission.ImagerieVoir, Permission.BlocVoir,
  Permission.MaterniteVoir, Permission.VisitesDomicileVoir, Permission.PrescriptionsSoinsVoir,
];

/**
 * LES vues d'un patient, une seule liste pour tout le produit : « Historique » (le fil de tous les modules), « Administratif » (coordonnées, couverture,
 * rendez-vous, factures), « Médical » (dossier du médecin) et « Soins » (écran de l'infirmier). Chaque vue n'existe que pour qui peut la lire ;
 * les écrans voisins du même patient s'ouvrent ainsi d'un clic, sous le même nom, depuis n'importe laquelle.
 */
export function patientViews(code: string, can: (p: Permission) => boolean): PatientViewTab[] {
  const views: PatientViewTab[] = [];
  if (PATIENT_ENTRY.some(can)) views.push({ key: 'historique', label: 'Historique', icon: 'history', commands: ['/patients', code, 'historique'] });
  if (can(Permission.DossierAdminVoir)) views.push({ key: 'admin', label: 'Administratif', icon: 'badge', commands: ['/patients', code] });
  if (can(Permission.DossierMedicalVoir)) views.push({ key: 'medical', label: 'Médical', icon: 'folder_shared', commands: ['/medecin/patient', code] });
  if (can(Permission.PrescriptionsSoinsVoir) || can(Permission.DossierMedicalVoir)) views.push({ key: 'soins', label: 'Soins', icon: 'medication', commands: ['/infirmier/patient', code] });
  return views;
}
