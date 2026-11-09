import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AnalyseComponent } from './analyse/analyse.component';
import { IncidentStatus, IncidentView, Indicators, QualityOptions } from './data/quality.model';
import { DeclarerComponent } from './declarer/declarer.component';
import { IndicateursComponent } from './indicateurs/indicateurs.component';

const OPTIONS: QualityOptions = {
  types: ['Soin', 'Matériel'], gravities: ['Mineure', 'Modérée', 'Grave', 'Critique'], services: ['Caisse', 'Bloc'], statuses: ['Déclaré', 'En analyse', 'Action en cours', 'Clôturé'], target_days: 7,
};
const permit = (permissions: string[]) => ({ provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } });

describe('DeclarerComponent (déclaration ouverte à tout le personnel)', () => {
  let http: HttpTestingController;
  let page: { ok: () => boolean; type: { set: (v: string) => void }; gravity: { set: (v: string) => void }; service: { set: (v: string) => void }; description: { set: (v: string) => void }; anonymous: { set: (v: boolean) => void }; send: () => void; again: () => void; result: () => unknown };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), permit([])] });   // aucune permission : tout le personnel peut déclarer
    http = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(DeclarerComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/quality/options').flush(OPTIONS);
  });

  afterEach(() => http.verify());

  const fill = () => {
    page.type.set('Soin');
    page.gravity.set('Modérée');
    page.service.set('Caisse');
    page.description.set('Panne du lecteur de cartes.');
  };

  it('l’envoi exige quatre choix : type, gravité, service et une phrase', () => {
    expect(page.ok()).toBe(false);
    page.type.set('Soin');
    page.gravity.set('Modérée');
    page.service.set('Caisse');
    expect(page.ok()).toBe(false);
    page.description.set('abc');
    expect(page.ok()).toBe(false);
    page.description.set('Panne du lecteur de cartes.');
    expect(page.ok()).toBe(true);
  });

  it('envoie la déclaration nominative par défaut et l’indique anonyme sur demande', () => {
    fill();
    page.send();
    const named = http.expectOne('/api/quality/incidents');
    expect(named.request.body).toEqual({ type: 'Soin', gravity: 'Modérée', service: 'Caisse', description: 'Panne du lecteur de cartes.', anonymous: false });
    named.flush({ code: 'INC-2026-044', anonymous: false, message: 'La responsable qualité la verra aujourd’hui.' });
    expect(page.result()).toMatchObject({ code: 'INC-2026-044' });

    page.again();
    expect(page.result()).toBeNull();
    expect(page.ok()).toBe(false);   // le formulaire est vidé
    fill();
    page.anonymous.set(true);
    page.send();
    const anon = http.expectOne('/api/quality/incidents');
    expect(anon.request.body.anonymous).toBe(true);
    anon.flush({ code: 'INC-2026-045', anonymous: true, message: 'x' });
  });

  it('un refus du serveur garde la saisie et n’affiche pas de confirmation', () => {
    fill();
    page.send();
    http.expectOne('/api/quality/incidents').flush({ message: 'Choisissez le type.' }, { status: 422, statusText: 'Unprocessable' });
    expect(page.result()).toBeNull();
    expect(page.ok()).toBe(true);
  });
});

const incident = (status: IncidentStatus, over: Partial<IncidentView> = {}): IncidentView => ({
  id: 1, code: 'INC-2026-041', date: '29/10', title: 'Erreur d’identité', type: 'Soin', service: 'Laboratoire', gravity: 'Grave', status, by: 'I. Diarra', late_analysis: false, description: 'Tube mal étiqueté.',
  cause: '', declared: '29/10/2026 09:15', can_close: false, closed: null, actions: [{ id: 5, label: 'Procédure', owner: 'R. Samaké', owner_user_id: null, due: '05/11/2026', due_late: false, progress: 40 }], ...over,
});

describe('AnalyseComponent', () => {
  let http: HttpTestingController;
  let page: { canSet: (s: IncidentStatus) => boolean; editable: () => boolean; canAdd: () => boolean; step: (id: number, p: number) => void };

  function open(permissions: string[], inc: IncidentView) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), permit(permissions)] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AnalyseComponent);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    http.expectOne('/api/quality/options').flush(OPTIONS);
    http.expectOne('/api/quality/owners').flush([]);
    http.expectOne('/api/quality/incidents/1').flush(inc);
    page = fixture.componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('modifier un statut exige « modifier » ; clôturer ou rouvrir exige aussi « valider »', () => {
    open(['qualite.voir', 'qualite.modifier'], incident('En analyse'));
    expect(page.canSet('Action en cours')).toBe(true);
    expect(page.canSet('En analyse')).toBe(false);   // déjà ce statut
    expect(page.canSet('Clôturé')).toBe(false);

    TestBed.resetTestingModule();
    open(['qualite.voir', 'qualite.modifier', 'qualite.valider'], incident('En analyse'));
    expect(page.canSet('Clôturé')).toBe(true);

    TestBed.resetTestingModule();
    open(['qualite.voir', 'qualite.modifier'], incident('Clôturé'));
    expect(page.canSet('En analyse')).toBe(false);   // rouvrir = valider

    TestBed.resetTestingModule();
    open(['qualite.voir'], incident('En analyse'));
    expect(page.canSet('Action en cours')).toBe(false);
  });

  it('un incident clôturé ne se modifie plus et l’ajout d’action exige « créer »', () => {
    open(['qualite.voir', 'qualite.modifier', 'qualite.creer'], incident('Clôturé'));
    expect(page.editable()).toBe(false);
    expect(page.canAdd()).toBe(false);

    TestBed.resetTestingModule();
    open(['qualite.voir', 'qualite.modifier'], incident('En analyse'));
    expect(page.editable()).toBe(true);
    expect(page.canAdd()).toBe(false);   // pas de droit « créer »
  });

  it('l’avancement monte par paliers de 20 % et repart de 0 après 100 %', () => {
    open(['qualite.voir', 'qualite.modifier'], incident('En analyse'));
    page.step(5, 40);
    const up = http.expectOne('/api/quality/actions/5');
    expect(up.request.body).toEqual({ progress: 60 });
    up.flush(incident('En analyse'));

    page.step(5, 100);
    const wrap = http.expectOne('/api/quality/actions/5');
    expect(wrap.request.body).toEqual({ progress: 0 });
    wrap.flush(incident('En analyse'));

    page.step(5, 90);   // jamais au-delà de 100
    const cap = http.expectOne('/api/quality/actions/5');
    expect(cap.request.body).toEqual({ progress: 100 });
    cap.flush(incident('En analyse'));
  });
});

describe('IndicateursComponent', () => {
  let http: HttpTestingController;
  let page: { cellBg: (v: number, g: number) => string; width: (d: number | null) => number; dec: (v: number) => string };
  const DATA: Indicators = {
    year: 2026, gravities: ['Mineure', 'Modérée', 'Grave', 'Critique'], target_days: 7, kpis: [], matrix: [{ type: 'Soin', cells: [6, 4, 3, 1], total: 14 }],
    delays: [{ gravity: 'Mineure', days: 3.1, closed: 2 }, { gravity: 'Grave', days: null, closed: 0 }],
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), permit(['qualite.voir'])] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(IndicateursComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/quality/indicators').flush(DATA);
    page = fixture.componentInstance as unknown as typeof page;
  });

  afterEach(() => http.verify());

  it('colore les cases selon la gravité : critique en rouge plein, grave orangé, zéro neutre', () => {
    expect(page.cellBg(0, 3)).toBe('var(--color-bg)');
    expect(page.cellBg(1, 3)).toBe('var(--color-danger)');
    expect(page.cellBg(2, 2)).toBe('var(--color-severe-tint)');
    expect(page.cellBg(6, 0)).toBe('var(--color-accent-strong-tint)');   // plus de la moitié du maximum
    expect(page.cellBg(1, 1)).toBe('var(--color-accent-tint)');
  });

  it('affiche un délai absent comme vide et les décimales avec la virgule', () => {
    expect(page.width(null)).toBe(0);
    expect(page.width(6)).toBe(50);   // sur une échelle de 12 jours
    expect(page.dec(3.1)).toBe('3,1');
  });
});
