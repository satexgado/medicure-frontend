import { Permission } from '../../core/models/auth/permission.enum';
import { HistoryFamily, HistoryItem } from './patient-history.model';

/** Libellé court et icône de chaque famille (le serveur ne connaît pas l'interface). */
export const FAMILY_VIEW: Record<HistoryFamily, { label: string; icon: string }> = {
  rdv: { label: 'Rendez-vous', icon: 'event' },
  consultation: { label: 'Consultation', icon: 'stethoscope' },
  analyses: { label: 'Analyses', icon: 'science' },
  imagerie: { label: 'Imagerie', icon: 'radiology' },
  ordonnance: { label: 'Ordonnance', icon: 'medication' },
  facture: { label: 'Facture', icon: 'receipt_long' },
  sejour: { label: 'Séjour', icon: 'bed' },
  urgences: { label: 'Urgences', icon: 'emergency' },
  bloc: { label: 'Bloc opératoire', icon: 'surgical' },
  maternite: { label: 'Maternité', icon: 'pregnant_woman' },
  domicile: { label: 'Domicile', icon: 'home' },
};

export interface HistoryLink {
  commands: string[];
  queryParams?: Record<string, string>;
  /** Où l'on arrive, dit en toutes lettres (infobulle et lecteurs d'écran). */
  title: string;
}

/**
 * UNE table « ligne de l'historique → écran du module où l'on AGIT sur cet élément ». Le lien n'existe que si la personne peut au moins LIRE l'écran visé
 * (le serveur reste juge) ; sinon la ligne reste un simple résumé. Mêmes écrans, mêmes adresses que le Parcours (`flow-actions.ts`).
 */
export function historyLink(item: Pick<HistoryItem, 'family' | 'ref' | 'status'>, patientCode: string, can: (p: Permission) => boolean): HistoryLink | null {
  const ref = item.ref;
  switch (item.family) {
    case 'consultation':
      return ref !== null && can(Permission.DossierMedicalVoir)
        ? { commands: ['/medecin/patient', patientCode, 'consultation', String(ref)], title: 'Ouvrir la consultation' }
        : null;
    case 'analyses':
      return ref !== null && can(Permission.LaboratoireVoir)
        ? { commands: ['/laboratoire/suivi'], queryParams: { demande: String(ref) }, title: 'Ouvrir la demande d’analyses' }
        : null;
    case 'imagerie':
      if (!can(Permission.ImagerieVoir)) return null;
      // Un compte rendu se lit à partir de sa rédaction ; avant, la demande vit dans la liste du service.
      return ref !== null && (item.status === 'Compte rendu en cours' || item.status === 'Validé')
        ? { commands: ['/imagerie/compte-rendu', String(ref)], title: 'Ouvrir l’examen d’imagerie' }
        : { commands: ['/imagerie/demandes'], title: 'Ouvrir les demandes d’imagerie' };
    case 'ordonnance':
      return can(Permission.PharmacieVoir) ? { commands: ['/pharmacie/dispensation'], title: 'Ouvrir la dispensation' } : null;
    case 'facture':
      return ref !== null && can(Permission.CaisseVoir)
        ? { commands: ['/caisse/jour'], queryParams: { facture: String(ref) }, title: 'Ouvrir la facture à la caisse' }
        : null;
    case 'sejour':
      return ref !== null && can(Permission.HospitalisationVoir) ? { commands: ['/hospitalisation/sejour', String(ref)], title: 'Ouvrir le séjour' } : null;
    case 'urgences':
      return ref !== null && can(Permission.UrgencesVoir) ? { commands: ['/urgences/visite', String(ref)], title: 'Ouvrir la visite aux urgences' } : null;
    case 'bloc':
      return ref !== null && can(Permission.BlocVoir) ? { commands: ['/bloc/intervention', String(ref)], title: 'Ouvrir l’intervention' } : null;
    case 'maternite':
      return ref !== null && can(Permission.MaterniteVoir) ? { commands: ['/maternite/dossier', String(ref)], title: 'Ouvrir le dossier de maternité' } : null;
    case 'domicile':
      return can(Permission.VisitesDomicileVoir) ? { commands: ['/domicile/demandes'], title: 'Ouvrir les visites à domicile' } : null;
    default:
      return null; // Rendez-vous : le résumé suffit (le panneau de réservation vit dans l'agenda).
  }
}

/** « Aujourd'hui », « Hier », « Demain » ou la date en toutes lettres : l'en-tête d'une journée du journal. */
export function dayHeading(day: string, today: Date = new Date()): string {
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const shift = (n: number) => iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  if (day === iso(today)) return 'Aujourd’hui';
  if (day === shift(-1)) return 'Hier';
  if (day === shift(1)) return 'Demain';
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Regroupe des lignes déjà triées (plus récentes d'abord) par jour, en gardant l'ordre. */
export function groupByDay<T extends { day: string }>(items: readonly T[]): { day: string; items: T[] }[] {
  const out: { day: string; items: T[] }[] = [];
  for (const it of items) {
    const last = out[out.length - 1];
    if (last && last.day === it.day) last.items.push(it);
    else out.push({ day: it.day, items: [it] });
  }
  return out;
}
