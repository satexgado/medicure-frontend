import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BlocOptions, PatientHit, Planning } from '../data/bloc.model';
import { PlanningComponent, isoDay } from './planning.component';

const OPTIONS: BlocOptions = {
  asa: [], rooms: [{ id: 1, name: 'Salle 1' }, { id: 2, name: 'Salle 2' }],
  surgeons: [{ id: 3, short_name: 'Dr Konaté', specialty: 'Chirurgie générale' }],
  anesthetists: [{ id: 4, short_name: 'Dr Coulibaly' }],
  durations: [30, 60, 90], anesthesia_types: ['Générale', 'Locale'], report_models: [], hours: { start: '08:00', end: '18:00', grid: 30 },
  legend: ['Programmée', 'Terminée'], supplies: [],
};
const PLANNING: Planning = {
  view: 'day', from: '2026-11-02', to: '2026-11-02', label: 'lundi 02/11/2026', rooms: OPTIONS.rooms,
  items: [{ id: 7, code: 'INT-0211-0001', room_id: 1, patient: 'KONATÉ Oumar', label: 'Cure de hernie', status: 'Terminée', team: 'Dr Konaté', time: '08:00–09:30', day: '2026-11-02', offset: 0, duration: 90 }],
};
const PATIENT: PatientHit = { code: 'MED-004902', name: 'BERTHÉ Lassina', age: 55, sex: 'M' };

describe('PlanningComponent (bloc opératoire)', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PlanningComponent>>;
  let page: {
    rooms: () => { id: number; items: unknown[] }[]; top: (i: unknown) => number; height: (i: unknown) => number; openDraft: () => void; edit: (p: object) => void;
    draft: () => { date: string; patient: unknown; anesthesia: string } | null; canConfirm: () => boolean; canSchedule: () => boolean; pick: (p: PatientHit) => void; pickSlot: (room: number, time: string) => void;
  };

  function open(permissions: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PlanningComponent);
    fixture.detectChanges();
    http.expectOne('/api/bloc/options').flush(OPTIONS);
    http.expectOne((r) => r.url === '/api/bloc/planning').flush(PLANNING);
    page = fixture.componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('classe les interventions par salle et les place à l’heure (56 px par heure)', () => {
    open([]);
    expect(page.rooms().map((r) => r.items.length)).toEqual([1, 0]);
    const item = PLANNING.items[0];
    expect(page.top(item)).toBe(2);
    expect(page.height(item)).toBe(80);   // 90 min = 84 px − 4 de marge
  });

  it('le bouton Programmer n’existe qu’avec le droit de créer', () => {
    open([]);
    expect(page.canSchedule()).toBe(false);
    TestBed.resetTestingModule();
    open(['bloc.creer']);
    expect(page.canSchedule()).toBe(true);
  });

  it('la programmation propose par défaut un jour ouvré à venir', () => {
    open(['bloc.creer']);
    page.openDraft();
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/bloc/slots').flush([]);

    const date = page.draft()!.date;
    const day = new Date(`${date}T12:00:00`).getDay();
    expect(date > isoDay(new Date())).toBe(true);
    expect([0, 6]).not.toContain(day);
  });

  it('les créneaux libres se recalculent avec le chirurgien et la durée choisis', () => {
    open(['bloc.creer']);
    page.openDraft();
    fixture.detectChanges();
    const first = http.expectOne((r) => r.url === '/api/bloc/slots');
    expect(first.request.params.get('duration')).toBe('60');
    expect(first.request.params.has('surgeon_id')).toBe(false);
    first.flush([]);

    page.edit({ surgeonId: 3, duration: 90 });
    fixture.detectChanges();
    const second = http.expectOne((r) => r.url === '/api/bloc/slots');
    expect(second.request.params.get('surgeon_id')).toBe('3');
    expect(second.request.params.get('duration')).toBe('90');
    second.flush([{ room_id: 1, room: 'Salle 1', times: ['10:00'] }]);
  });

  it('on ne peut programmer qu’avec patient, intervention, chirurgien, créneau et (sauf anesthésie locale) anesthésiste', () => {
    open(['bloc.creer']);
    page.openDraft();
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/bloc/slots').flush([{ room_id: 1, room: 'Salle 1', times: ['10:00'] }]);
    expect(page.canConfirm()).toBe(false);

    page.pick(PATIENT);
    page.edit({ label: 'Hernie ombilicale', surgeonId: 3 });
    page.pickSlot(1, '10:00');
    expect(page.canConfirm()).toBe(false);   // anesthésie générale : il manque l’anesthésiste

    page.edit({ anesthetistId: 4 });
    expect(page.canConfirm()).toBe(true);

    page.edit({ anesthesia: 'Locale', anesthetistId: null });
    expect(page.canConfirm()).toBe(true);

    page.edit({ label: 'ab' });
    expect(page.canConfirm()).toBe(false);
    fixture.detectChanges();
    http.match((r) => r.url === '/api/bloc/slots').forEach((r) => r.flush([]));
  });
});
