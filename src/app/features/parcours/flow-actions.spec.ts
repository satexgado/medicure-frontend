import { Permission } from '../../core/models/auth/permission.enum';
import { flowAction } from './flow-actions';
import { minutesText } from './flow.model';

const can = (...granted: Permission[]) => (p: Permission) => granted.includes(p);
const chip = (patient_code: string | null, ref: string | null = null, kind: 'visit' | 'lab' | 'imaging' | 'invoice' | null = null, state: string | null = null) => ({ patient_code, ref, kind, state });

describe('flowAction : où mène une pastille', () => {
  it('urgences : la visite, même sans dossier rattaché (c’était le clic « sans action »)', () => {
    const a = flowAction('urgences', chip(null, '7'), can(Permission.UrgencesVoir));
    expect(a?.commands).toEqual(['/urgences/visite', '7']);
    expect(flowAction('urgences', chip(null, '7'), can())).toBeNull();
    expect(flowAction('urgences', chip(null, null), can(Permission.UrgencesVoir))).toBeNull();
  });

  it('examens : la demande d’analyses ouvre le tiroir du labo ; « Traiter » seulement si on peut agir', () => {
    const lab = flowAction('examens', chip('MED-1', 'DEM-0411-0003', 'lab'), can(Permission.LaboratoireVoir, Permission.LaboratoireModifier));
    expect(lab).toMatchObject({ label: 'Traiter', commands: ['/laboratoire/suivi'], queryParams: { demande: 'DEM-0411-0003' } });
    expect(flowAction('examens', chip('MED-1', 'DEM-0411-0003', 'lab'), can(Permission.LaboratoireVoir))?.label).toBe('Ouvrir');
    // Chaque source sous son droit : un biologiste n’est pas envoyé vers l’imagerie.
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Demandé'), can(Permission.LaboratoireVoir))).toBeNull();
  });

  it('imagerie : l’étape utile selon le statut, calquée sur la file du radiologue (jamais une écriture lancée par un clic)', () => {
    const rad = can(Permission.ImagerieVoir, Permission.ImagerieModifier);
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Demandé'), rad)).toMatchObject({ label: 'Programmer', commands: ['/imagerie/programmer', '12'] });
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Compte rendu en cours'), rad)).toMatchObject({ label: 'Rédiger', commands: ['/imagerie/compte-rendu', '12'] });
    // Programmé / Réalisé : actions qui modifient l’examen depuis la liste → la liste.
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Programmé'), rad)).toMatchObject({ label: 'Traiter', commands: ['/imagerie/demandes'] });
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Réalisé'), rad)?.commands).toEqual(['/imagerie/demandes']);
    // Lecture seule : jamais « Programmer » (la route exige « modifier »), seulement ouvrir.
    const reader = can(Permission.ImagerieVoir);
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Demandé'), reader)).toMatchObject({ label: 'Ouvrir', commands: ['/imagerie/demandes'] });
    expect(flowAction('examens', chip('MED-1', '12', 'imaging', 'Compte rendu en cours'), reader)).toMatchObject({ label: 'Ouvrir', commands: ['/imagerie/compte-rendu', '12'] });
  });

  it('caisse et pharmacie : le verbe du métier si la personne agit, « Ouvrir » sinon', () => {
    expect(flowAction('caisse', chip('MED-1'), can(Permission.CaisseVoir, Permission.CaisseCreer))).toMatchObject({ label: 'Encaisser', commands: ['/caisse/jour'] });
    expect(flowAction('caisse', chip('MED-1'), can(Permission.CaisseVoir))?.label).toBe('Ouvrir');
    // Avec la facture connue, la file sélectionne celle du patient ; sans (acte pas encore facturé), la file seule.
    expect(flowAction('caisse', chip('MED-1', 'FAC-1511-0003', 'invoice'), can(Permission.CaisseVoir, Permission.CaisseCreer))).toMatchObject({ queryParams: { facture: 'FAC-1511-0003' } });
    expect(flowAction('caisse', chip('MED-1'), can(Permission.CaisseVoir, Permission.CaisseCreer))?.queryParams).toBeUndefined();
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

describe('minutesText : durées lisibles', () => {
  it('minutes, heures, puis jours au-delà de 24 h (un vieux passage ne s’écrit pas « 273 h »)', () => {
    expect([5, 65, 1439, 1440, 16388].map(minutesText)).toEqual(['5 min', '1 h 05', '23 h 59', '1 j 0 h', '11 j 9 h']);
  });
});
