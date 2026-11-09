import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AccouchementComponent } from './dossier/accouchement.component';
import { DossierState } from './dossier/dossier-state';
import { SalleComponent } from './dossier/salle.component';
import { PregnancyFile } from './data/maternity.model';
import { DossiersComponent } from './dossiers/dossiers.component';

const OPTIONS = {
  rooms: ['Salle 1', 'Salle 2', 'Attente'], blood_groups: ['O Rh+'], visit_types: ['CPN', 'Échographie'], risk_levels: ['danger', 'warning'], birth_modes: ['Voie basse', 'Césarienne'],
  deliveries: ['Complète'], complications: ['Aucune'], sexes: { F: 'Fille', M: 'Garçon' }, apgar_minutes: [1, 5, 10], apgar_alert_below: 7, care: ['BCG'], bleeding: ['Modérés'], uterus: ['Mou'],
  baby_colors: ['Rose'], bleeding_alert: 'Abondants', uterus_alert: 'Mou', cesarean_mode: 'Césarienne', limits: {},
};

const permit = (permissions: string[]) => ({ provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } });

function file(over: Partial<PregnancyFile> = {}): PregnancyFile {
  return {
    id: 1, status: 'En cours', stage: 'Salle de naissance', mother: { name: 'DOUMBIA Rokia', code: 'MED-003311', age: 30, gp: 'G3 P2', term: '39 SA + 4 j', blood_group: 'O Rh+', due: '05/11/2026' }, baby: null,
    follow: { next_visit: null, visits: [], risks: [] }, birth: null, newborn: null, postpartum: null, pair: null,
    labor: {
      id: 9, room: 'Salle 1', status: 'En cours', admitted: '05:00', stage: 'Travail actif · 6 cm', phase: 'active', alert: null, action_crossed: false, rows: [],
      chart: { hours_shown: 12, max_cm: 10, start: '05:30', alert: [[0, 4], [6, 10]], action: [[4, 4], [10, 10]], points: [{ h: 0, dilation: 4, time: '05:30', behind_alert: false, past_action: false }, { h: 1, dilation: 5, time: '06:30', behind_alert: false, past_action: false }] },
    },
    ...over,
  };
}

describe('SalleComponent (partogramme)', () => {
  let http: HttpTestingController;
  let page: { polyline: () => string; clock: (start: string, h: number) => string; dec: (v: number) => string; examOk: () => boolean; edit: (p: object) => void; x: (h: number) => number; y: (cm: number) => number };
  let state: DossierState;

  function open(permissions: string[], f: PregnancyFile) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), DossierState, permit(permissions)] });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.inject(DossierState);
    http.expectOne('/api/maternity/options').flush(OPTIONS);
    state.file.set(f);
    page = TestBed.createComponent(SalleComponent).componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('dessine les points aux repères de la maquette (50 px par heure, 30 px par cm)', () => {
    open(['maternite.voir'], file());
    expect(page.x(0)).toBe(40);
    expect(page.y(4)).toBe(190);
    expect(page.polyline()).toBe('40,190 90,160');
  });

  it('les heures de l’axe partent de la première phase active', () => {
    open(['maternite.voir'], file());
    expect(page.clock('05:30', 0)).toBe('05:30');
    expect(page.clock('05:30', 2)).toBe('07:30');
    expect(page.clock('23:30', 2)).toBe('01:30');
  });

  it('affiche la dilatation avec la virgule décimale', () => {
    open(['maternite.voir'], file());
    expect(page.dec(5.5)).toBe('5,5');
    expect(page.dec(6)).toBe('6');
  });

  it('un examen exige une dilatation et un RCF entier', () => {
    open(['maternite.voir', 'maternite.modifier'], file());
    expect(page.examOk()).toBe(false);
    page.edit({ dilation: '7', fhr: '14x' });
    expect(page.examOk()).toBe(false);
    page.edit({ fhr: '140' });
    expect(page.examOk()).toBe(true);
    page.edit({ dilation: '7,5' });
    expect(page.examOk()).toBe(true);
    page.edit({ dilation: 'sept' });
    expect(page.examOk()).toBe(false);
  });
});

describe('AccouchementComponent', () => {
  let http: HttpTestingController;
  let page: { ok: () => boolean; edit: (k: string, v: string) => void; register: () => void; form: () => { mode: string } };

  function open(f: PregnancyFile) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }]), DossierState, permit(['maternite.voir', 'maternite.creer'])] });
    http = TestBed.inject(HttpTestingController);
    const state = TestBed.inject(DossierState);
    http.expectOne('/api/maternity/options').flush(OPTIONS);
    state.file.set(f);
    page = TestBed.createComponent(AccouchementComponent).componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('l’enregistrement exige l’heure et les intervenants', () => {
    open(file());
    expect(page.ok()).toBe(false);   // intervenants vides
    page.edit('team', 'N. Tangara (SF), Dr Sow');
    expect(page.ok()).toBe(true);
    page.edit('time', '');
    expect(page.ok()).toBe(false);
  });

  it('envoie le mode, la délivrance, les complications, le sexe, l’heure du jour et l’équipe', () => {
    open(file());
    page.edit('mode', 'Césarienne');
    page.edit('team', 'N. Tangara (SF), Dr Sow');
    page.edit('time', '10:42');
    page.register();
    const req = http.expectOne('/api/maternity/pregnancies/1/birth');
    expect(req.request.body).toMatchObject({ mode: 'Césarienne', delivery: 'Complète', complication: 'Aucune', baby_sex: 'F', team: 'N. Tangara (SF), Dr Sow' });
    expect(req.request.body.born_at).toMatch(/^\d{4}-\d{2}-\d{2} 10:42$/);
    req.flush(file({ status: 'Accouchée', stage: 'Post-partum' }));
  });
});

describe('DossiersComponent', () => {
  let http: HttpTestingController;
  let page: { draftOk: () => boolean; openDraft: () => void; edit: (p: object) => void; canCreate: () => boolean };

  function open(permissions: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), permit(permissions)] });
    http = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(DossiersComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/maternity/options').flush(OPTIONS);
    http.expectOne('/api/maternity/board').flush({ labor: [], prenatal: [], postpartum: [] });
  }

  afterEach(() => http.verify());

  it('l’ouverture d’un suivi exige patiente, date prévue et une parité inférieure à la gestité', () => {
    open(['maternite.voir', 'maternite.creer']);
    page.openDraft();
    expect(page.draftOk()).toBe(false);
    page.edit({ patient: { code: 'MED-1', name: 'A', age: 28, sex: 'F' }, due: '2027-02-01', gravida: '2', para: '2' });
    expect(page.draftOk()).toBe(false);   // P = G : impossible
    page.edit({ para: '1' });
    expect(page.draftOk()).toBe(true);
    page.edit({ gravida: '0', para: '0' });
    expect(page.draftOk()).toBe(false);
  });

  it('le bouton d’ouverture n’existe qu’avec le droit de créer', () => {
    open(['maternite.voir']);
    expect(page.canCreate()).toBe(false);
  });
});
