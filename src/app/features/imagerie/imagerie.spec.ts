import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CompteRenduComponent } from './compte-rendu/compte-rendu.component';
import { ImagingOptions, ImagingRequestView, ImagingStatus, QueueRow } from './data/imaging.model';
import { DemandesComponent } from './demandes/demandes.component';

/** jsdom n'a pas d'IntersectionObserver : la file l'utilise pour le défilement infini. */
beforeEach(() => {
  (globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver = class {
    observe(): void {}
    disconnect(): void {}
  };
});

const permit = (permissions: string[]) => ({ provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } });

const OPTIONS: ImagingOptions = {
  statuses: ['Demandé', 'Programmé', 'Réalisé', 'Compte rendu en cours', 'Validé'],
  devices: [{ code: 'radio', name: 'Radiographie numérique', room: 'Salle 1', equipped: true, sub: 'Salle 1 · disponible' }],
  exams: [{ id: 1, label: 'Radiographie thorax face', device: 'radio' }],
  prescribers: [{ id: 1, name: 'Dr Keïta' }],
  report_models: [
    { name: 'Radio thorax', device: 'radio', findings: 'Cliché de face, en inspiration, bien centré.', conclusion: 'Radiographie thoracique normale.' },
    { name: 'Échographie rénale', device: 'echo', findings: 'Reins de taille normale.', conclusion: 'Sans anomalie.' },
  ],
  preparations: { radio: 'Retirer bijoux.', echo: 'À jeun.', scan: '' }, max_images: 12,
};

const row = (status: ImagingStatus, over: Partial<QueueRow> = {}): QueueRow => ({
  id: 1, code: 'IMG-0211-0001', patient: 'CISSÉ Seydou', patient_code: 'MED-003201', sub: '41 ans · urgences', exam: 'Radiographie thorax face', urgent: false, prescriber: 'Dr Traoré', slot: '—', status, device: 'radio', device_name: 'Radiographie numérique', patient_notified: false, ...over,
});

const view = (status: ImagingStatus, over: Partial<ImagingRequestView> = {}): ImagingRequestView => ({
  ...row(status), patient_code: 'MED-002290', clinical: 'Douleur thoracique', preparation: null, scheduled_at: null, performed: null,
  report: { model: null, findings: '', conclusion: '' }, validated: null, images: [], image_count: 0, corrected_at: null, corrections: [], cancel_reason: null, ...over,
});

describe('DemandesComponent (file des demandes)', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<DemandesComponent>>;
  let page: { action: (r: QueueRow) => string; canCreate: () => boolean; openDraft: () => void; edit: (p: object) => void; draftOk: () => boolean; tabs: () => string[] };

  function open(permissions: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), permit(permissions)] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DemandesComponent);
    fixture.detectChanges();
    http.expectOne('/api/imaging/options').flush(OPTIONS);
    http.expectOne('/api/imaging/counts').flush({ Tous: 0 });
    page = fixture.componentInstance as unknown as typeof page;
  }

  afterEach(() => {
    http.match((r) => r.url === '/api/imaging/requests').forEach((r) => r.flush({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }));
    http.verify();
  });

  it('propose l’action suivante selon le statut, seulement à qui travaille l’examen', () => {
    open(['imagerie.voir', 'imagerie.modifier']);
    expect(page.action(row('Demandé'))).toBe('Programmer');
    expect(page.action(row('Programmé'))).toBe('Marquer réalisé');
    expect(page.action(row('Réalisé'))).toBe('Rédiger');
    expect(page.action(row('Compte rendu en cours'))).toBe('Continuer');
    expect(page.action(row('Validé'))).toBe('Lire');
  });

  it('un prescripteur (voir seulement) ne peut que lire un compte rendu validé', () => {
    open(['imagerie.voir']);
    expect(page.action(row('Demandé'))).toBe('');
    expect(page.action(row('Programmé'))).toBe('');
    expect(page.action(row('Compte rendu en cours'))).toBe('');
    expect(page.action(row('Validé'))).toBe('Lire');
  });

  it('la file ouvre sur « À traiter » (le travail), puis « Tous » et les statuts', () => {
    open(['imagerie.voir']);
    expect(page.tabs()).toEqual(['À traiter', 'Tous', 'Demandé', 'Programmé', 'Réalisé', 'Compte rendu en cours', 'Validé']);
    expect((page as unknown as { status: () => string }).status()).toBe('À traiter');
  });

  it('la demande exige patient, examen et prescripteur, et n’existe qu’avec le droit de créer', () => {
    open(['imagerie.voir']);
    expect(page.canCreate()).toBe(false);
    TestBed.resetTestingModule();
    http.match(() => true);
    open(['imagerie.voir', 'imagerie.creer']);
    page.openDraft();
    expect(page.draftOk()).toBe(false);
    page.edit({ patient: { code: 'MED-1', name: 'A', age: 4, sex: 'F' }, examId: 1 });
    expect(page.draftOk()).toBe(false);
    page.edit({ prescriberId: 1 });
    expect(page.draftOk()).toBe(true);
  });
});

describe('CompteRenduComponent', () => {
  let http: HttpTestingController;
  let page: { editable: () => boolean; canValidate: () => boolean; complete: () => boolean; models: () => { name: string }[]; findings: { set: (v: string) => void }; conclusion: { set: (v: string) => void }; applyModel: (n: string) => void; model: () => string | null };

  function open(permissions: string[], r: ImagingRequestView) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), permit(permissions)] });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CompteRenduComponent);
    fixture.componentRef.setInput('id', '1');
    fixture.detectChanges();
    http.expectOne('/api/imaging/options').flush(OPTIONS);
    http.expectOne('/api/imaging/requests/1').flush(r);
    page = fixture.componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('n’est modifiable que par qui travaille l’examen et avant la validation', () => {
    open(['imagerie.voir', 'imagerie.modifier'], view('Compte rendu en cours'));
    expect(page.editable()).toBe(true);

    TestBed.resetTestingModule();
    open(['imagerie.voir', 'imagerie.modifier'], view('Validé', { validated: { by: 'Dr Dicko', at: '02/11/2026 10:00' } }));
    expect(page.editable()).toBe(false);

    TestBed.resetTestingModule();
    open(['imagerie.voir'], view('Compte rendu en cours', { report: null }));
    expect(page.editable()).toBe(false);
  });

  it('la validation exige le droit de valider et des résultats et une conclusion suffisants', () => {
    open(['imagerie.voir', 'imagerie.modifier', 'imagerie.valider'], view('Compte rendu en cours'));
    expect(page.canValidate()).toBe(true);
    expect(page.complete()).toBe(false);
    page.findings.set('Cliché de face, en inspiration.');
    expect(page.complete()).toBe(false);
    page.conclusion.set('Normale.');
    expect(page.complete()).toBe(true);
    page.findings.set('court');
    expect(page.complete()).toBe(false);
  });

  it('ne propose que les modèles de l’appareil de l’examen et les applique', () => {
    open(['imagerie.voir', 'imagerie.modifier'], view('Compte rendu en cours'));
    expect(page.models().map((m) => m.name)).toEqual(['Radio thorax']);
    page.applyModel('Échographie rénale');   // autre appareil : ignoré
    expect(page.model()).toBeNull();
    page.applyModel('Radio thorax');
    expect(page.model()).toBe('Radio thorax');
    expect(page.complete()).toBe(true);
  });
});
