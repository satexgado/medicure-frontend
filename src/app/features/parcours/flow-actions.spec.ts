import { Permission } from '../../core/models/auth/permission.enum';
import { flowAction } from './flow-actions';

const can = (...granted: Permission[]) => (p: Permission) => granted.includes(p);
const chip = (patient_code: string | null, ref: string | null = null) => ({ patient_code, ref });

describe('flowAction : où mène une pastille', () => {
  it('urgences : la visite, même sans dossier rattaché (c’était le clic « sans action »)', () => {
    const a = flowAction('urgences', chip(null, '7'), can(Permission.UrgencesVoir));
    expect(a?.commands).toEqual(['/urgences/visite', '7']);
    expect(flowAction('urgences', chip(null, '7'), can())).toBeNull();
    expect(flowAction('urgences', chip(null, null), can(Permission.UrgencesVoir))).toBeNull();
  });

  it('examens : la demande d’analyses ouvre le tiroir du labo, l’imagerie la liste des demandes ; « Traiter » seulement si on peut agir', () => {
    const lab = flowAction('examens', chip('MED-1', 'DEM-0411-0003'), can(Permission.LaboratoireVoir, Permission.LaboratoireModifier));
    expect(lab).toMatchObject({ label: 'Traiter', commands: ['/laboratoire/suivi'], queryParams: { demande: 'DEM-0411-0003' } });
    expect(flowAction('examens', chip('MED-1', 'DEM-0411-0003'), can(Permission.LaboratoireVoir))?.label).toBe('Ouvrir');
    expect(flowAction('examens', chip('MED-1', 'IMG-0411-0001'), can(Permission.ImagerieVoir))?.commands).toEqual(['/imagerie/demandes']);
    // Chaque source sous son droit : un biologiste n’est pas envoyé vers l’imagerie.
    expect(flowAction('examens', chip('MED-1', 'IMG-0411-0001'), can(Permission.LaboratoireVoir))).toBeNull();
  });

  it('caisse et pharmacie : le verbe du métier si la personne agit, « Ouvrir » sinon', () => {
    expect(flowAction('caisse', chip('MED-1'), can(Permission.CaisseVoir, Permission.CaisseCreer))).toMatchObject({ label: 'Encaisser', commands: ['/caisse/jour'] });
    expect(flowAction('caisse', chip('MED-1'), can(Permission.CaisseVoir))?.label).toBe('Ouvrir');
    expect(flowAction('pharmacie', chip('MED-1'), can(Permission.PharmacieVoir, Permission.PharmacieCreer))).toMatchObject({ label: 'Délivrer', commands: ['/pharmacie/dispensation'] });
    expect(flowAction('pharmacie', chip('MED-1'), can())).toBeNull();
  });

  it('attente, consultation, accueil : le dossier ou l’écran de soins du patient (il faut un dossier et le droit de le lire)', () => {
    expect(flowAction('attente', chip('MED-1'), can(Permission.DossierMedicalVoir))?.commands).toEqual(['/medecin/patient', 'MED-1']);
    expect(flowAction('consultation', chip('MED-1'), can())).toBeNull();
    expect(flowAction('attente', chip(null), can(Permission.DossierMedicalVoir))).toBeNull();
    const accueil = flowAction('accueil', chip('MED-1'), can(Permission.DossierMedicalVoir, Permission.DossierMedicalModifier));
    expect(accueil).toMatchObject({ label: 'Constantes', commands: ['/infirmier/patient', 'MED-1'], queryParams: { onglet: 'constantes', from: 'parcours' } });
  });

  it('« Sortis récemment » : rien à faire, la fiche rapide suffit', () => {
    expect(flowAction('sorti', chip('MED-1'), can(Permission.AgendaVoir, Permission.CaisseVoir))).toBeNull();
  });
});
