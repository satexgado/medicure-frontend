import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { dayHeading, groupByDay, historyLink } from './patient-history.links';
import { PatientViewKey, patientViews } from './patient-views';
import { PatientViewsComponent } from './patient-views.component';

const CODE = 'MED-003187';
const can = (...perms: Permission[]) => (p: Permission) => perms.includes(p);

describe('patientViews (la liste unique des vues d’un patient)', () => {
  it('chaque vue n’existe que pour qui peut la lire, sous le même nom partout', () => {
    expect(patientViews(CODE, can(Permission.DossierAdminVoir)).map((v) => v.label)).toEqual(['Historique', 'Administratif']);
    expect(patientViews(CODE, can(Permission.DossierMedicalVoir)).map((v) => v.label)).toEqual(['Historique', 'Médical', 'Soins']);
    expect(patientViews(CODE, can(Permission.PrescriptionsSoinsVoir)).map((v) => v.label)).toEqual(['Historique', 'Soins']);
    expect(patientViews(CODE, can(Permission.CaisseVoir)).map((v) => v.label)).toEqual(['Historique']);
    expect(patientViews(CODE, can(Permission.RhVoir))).toEqual([]);
  });

  it('les adresses sont celles des écrans existants', () => {
    const all = patientViews(CODE, can(Permission.DossierAdminVoir, Permission.DossierMedicalVoir, Permission.PrescriptionsSoinsVoir));
    expect(Object.fromEntries(all.map((v) => [v.key, v.commands.join('/')]))).toEqual({
      historique: `/patients/${CODE}/historique`, admin: `/patients/${CODE}`, medical: `/medecin/patient/${CODE}`, soins: `/infirmier/patient/${CODE}`,
    });
  });
});

@Component({ imports: [PatientViewsComponent], template: `<mc-patient-views [code]="code" [current]="current" />` })
class HostComponent {
  code = CODE;
  current: PatientViewKey = 'admin';
}

describe('PatientViewsComponent', () => {
  function render(perms: Permission[], current: PatientViewKey = 'admin') {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p) } }] });
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.current = current;
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('marque la vue courante et laisse les autres en liens', () => {
    const el = render([Permission.DossierAdminVoir, Permission.DossierMedicalVoir], 'medical');
    const tabs = Array.from(el.querySelectorAll('a.tabs__tab'));
    expect(tabs.map((t) => t.textContent?.trim())).toEqual(['Historique', 'Administratif', 'Médical', 'Soins']);
    expect(el.querySelector('a[aria-current="page"]')?.textContent).toContain('Médical');
    expect(tabs[1].getAttribute('href')).toBe(`/patients/${CODE}`);
  });

  it('disparaît quand il n’y a qu’une seule vue (rien à choisir)', () => {
    expect(render([Permission.CaisseVoir], 'historique').querySelector('nav')).toBeNull();
  });
});

describe('historyLink (ligne du fil → écran du module)', () => {
  const full = can(
    Permission.DossierMedicalVoir, Permission.LaboratoireVoir, Permission.ImagerieVoir, Permission.PharmacieVoir, Permission.CaisseVoir, Permission.HospitalisationVoir,
    Permission.UrgencesVoir, Permission.BlocVoir, Permission.MaterniteVoir, Permission.VisitesDomicileVoir,
  );

  it('chaque famille ouvre l’écran où l’on agit sur cet élément', () => {
    const link = (family: Parameters<typeof historyLink>[0]['family'], ref: string | number | null, status: string | null = null) => historyLink({ family, ref, status }, CODE, full);
    expect(link('consultation', 12)?.commands).toEqual(['/medecin/patient', CODE, 'consultation', '12']);
    expect(link('analyses', 'DEM-1611-0001')).toMatchObject({ commands: ['/laboratoire/suivi'], queryParams: { demande: 'DEM-1611-0001' } });
    expect(link('facture', 'FAC-9')).toMatchObject({ commands: ['/caisse/jour'], queryParams: { facture: 'FAC-9' } });
    expect(link('sejour', 4)?.commands).toEqual(['/hospitalisation/sejour', '4']);
    expect(link('urgences', 8)?.commands).toEqual(['/urgences/visite', '8']);
    expect(link('bloc', 3)?.commands).toEqual(['/bloc/intervention', '3']);
    expect(link('maternite', 7)?.commands).toEqual(['/maternite/dossier', '7']);
    expect(link('ordonnance', null)?.commands).toEqual(['/pharmacie/dispensation']);
    expect(link('domicile', null)?.commands).toEqual(['/domicile/demandes']);
    expect(link('rdv', null)).toBeNull();
  });

  it('l’imagerie suit son état : compte rendu à partir de la rédaction, sinon la liste du service', () => {
    expect(historyLink({ family: 'imagerie', ref: 5, status: 'Validé' }, CODE, full)?.commands).toEqual(['/imagerie/compte-rendu', '5']);
    expect(historyLink({ family: 'imagerie', ref: 5, status: 'Demandé' }, CODE, full)?.commands).toEqual(['/imagerie/demandes']);
  });

  it('sans le droit de lire l’écran visé, la ligne reste un simple résumé', () => {
    const none = can();
    for (const family of ['consultation', 'analyses', 'imagerie', 'ordonnance', 'facture', 'sejour', 'urgences', 'bloc', 'maternite', 'domicile'] as const) {
      expect(historyLink({ family, ref: 1, status: 'Validé' }, CODE, none)).toBeNull();
    }
  });
});

describe('journée du fil', () => {
  const today = new Date(2026, 10, 17); // 17 novembre 2026

  it('« Aujourd’hui », « Hier », « Demain », sinon la date en toutes lettres', () => {
    expect(dayHeading('2026-11-17', today)).toBe('Aujourd’hui');
    expect(dayHeading('2026-11-16', today)).toBe('Hier');
    expect(dayHeading('2026-11-18', today)).toBe('Demain');
    expect(dayHeading('2026-10-02', today)).toContain('2 octobre 2026');
  });

  it('regroupe par jour en gardant l’ordre', () => {
    const groups = groupByDay([{ day: 'b', n: 1 }, { day: 'b', n: 2 }, { day: 'a', n: 3 }]);
    expect(groups.map((g) => [g.day, g.items.map((i) => i.n)])).toEqual([['b', [1, 2]], ['a', [3]]]);
  });
});
