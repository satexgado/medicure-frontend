import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { Surgery, SurgeryStatus } from '../data/bloc.model';
import { AnesthesieComponent } from './anesthesie.component';
import { SurgeryState } from './surgery-state';

const CRITERIA = ['act', 'resp', 'circ', 'cons', 'spo'];

function surgery(status: SurgeryStatus, values: (number | null)[]): Surgery {
  const criteria = CRITERIA.map((key, i) => ({ key, label: key, options: ['a', 'b', 'c'], value: values[i] }));
  return {
    asa: null, id: 4, code: 'INT-0211-0004', status, cancel_reason: null, patient: { code: 'MED-002290', name: 'CISSÉ Seydou', age: 40, sex: 'M' }, allergies: [], label: 'Appendicectomie', room: 'Salle 2', room_id: 2,
    date: '02/11/2026', day: '2026-11-02', time: '08:30–11:00', duration: 150, surgeon: 'Dr Dicko', anesthetist: 'Dr Sacko', team: 'Dr Dicko', anesthesia_type: 'Générale', equipment: null, anesthesia_consult: null,
    prep: [], prepared: true, checklist: { phase: 3, phases: [] }, readings: [],
    aldrete: { criteria, score: values.reduce<number>((a, v) => a + (v ?? 0), 0), complete: values.every((v) => v !== null), min: 9, released: null },
    report: { model: null, text: '', signed: null }, supplies: { lines: [], total: 0, sent_at: null },
  };
}

describe('AnesthesieComponent (feuille d’anesthésie et réveil)', () => {
  let http: HttpTestingController;
  let page: { canRelease: () => boolean; scoring: () => boolean; canRead: () => boolean; draftOk: () => boolean; edit: (p: object) => void; add: () => void; release: () => void };
  let state: SurgeryState;

  function open(permissions: string[], op: Surgery) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), SurgeryState, { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }] });
    http = TestBed.inject(HttpTestingController);
    state = TestBed.inject(SurgeryState);
    state.surgery.set(op);
    page = TestBed.createComponent(AnesthesieComponent).componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('la sortie exige le droit de valider, le salon de réveil et un score complet d’au moins 9', () => {
    open(['bloc.modifier', 'bloc.valider'], surgery('Réveil', [2, 2, 2, 1, 2]));
    expect(page.canRelease()).toBe(true);

    TestBed.resetTestingModule();
    open(['bloc.modifier', 'bloc.valider'], surgery('Réveil', [2, 2, 2, 1, 1]));   // 8
    expect(page.canRelease()).toBe(false);

    TestBed.resetTestingModule();
    open(['bloc.modifier', 'bloc.valider'], surgery('Réveil', [2, 2, 2, 2, null]));   // incomplet malgré 8 points
    expect(page.canRelease()).toBe(false);

    TestBed.resetTestingModule();
    open(['bloc.modifier'], surgery('Réveil', [2, 2, 2, 2, 2]));   // pas le droit de valider
    expect(page.canRelease()).toBe(false);

    TestBed.resetTestingModule();
    open(['bloc.valider'], surgery('En salle', [2, 2, 2, 2, 2]));   // pas encore au réveil
    expect(page.canRelease()).toBe(false);
  });

  it('le score d’Aldrete et les relevés ne se saisissent qu’avec le droit de modifier et au bon moment', () => {
    open([], surgery('Réveil', [null, null, null, null, null]));
    expect(page.scoring()).toBe(false);
    expect(page.canRead()).toBe(false);

    TestBed.resetTestingModule();
    open(['bloc.modifier'], surgery('Réveil', [null, null, null, null, null]));
    expect(page.scoring()).toBe(true);
    expect(page.canRead()).toBe(true);

    TestBed.resetTestingModule();
    open(['bloc.modifier'], surgery('En salle', [null, null, null, null, null]));
    expect(page.scoring()).toBe(false);   // l'Aldrete est un score de réveil
    expect(page.canRead()).toBe(true);

    TestBed.resetTestingModule();
    open(['bloc.modifier'], surgery('Terminée', [2, 2, 2, 2, 2]));
    expect(page.scoring()).toBe(false);
    expect(page.canRead()).toBe(false);
  });

  it('un relevé exige une TA « 12/7 », une FC et une SpO2', () => {
    open(['bloc.modifier'], surgery('En salle', [null, null, null, null, null]));
    expect(page.draftOk()).toBe(false);
    page.edit({ bp: 'abc', hr: '80', spo2: '99' });
    expect(page.draftOk()).toBe(false);
    page.edit({ bp: '12/7' });
    expect(page.draftOk()).toBe(true);
    page.edit({ spo2: '' });
    expect(page.draftOk()).toBe(false);
  });

  it('ajouter un relevé envoie des nombres (EtCO2 vide = absent) puis vide le formulaire', () => {
    open(['bloc.modifier'], surgery('En salle', [null, null, null, null, null]));
    page.edit({ bp: '11/7', hr: '78', spo2: '98', etco2: '', event: ' Ocytocine ' });
    page.add();

    const req = http.expectOne('/api/bloc/interventions/4/readings');
    expect(req.request.body).toEqual({ bp: '11/7', hr: 78, spo2: 98, etco2: null, event: 'Ocytocine' });
    req.flush({ ...surgery('En salle', [null, null, null, null, null]), readings: [{ t: '09:40', bp: '11/7', hr: 78, spo2: 98, etco2: null, event: 'Ocytocine', by: 'Dr Keïta' }] });

    expect(state.surgery()?.readings).toHaveLength(1);
    expect(page.draftOk()).toBe(false);   // formulaire vidé
  });

  it('un refus du serveur n’altère pas l’intervention affichée', () => {
    open(['bloc.modifier', 'bloc.valider'], surgery('Réveil', [2, 2, 2, 1, 2]));
    page.release();
    http.expectOne('/api/bloc/interventions/4/release').flush({ message: 'Score 8 / 10' }, { status: 422, statusText: 'Unprocessable' });
    expect(state.surgery()?.status).toBe('Réveil');
    expect(state.busy()).toBe(false);
  });
});
