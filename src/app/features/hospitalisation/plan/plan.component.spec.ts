import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BedStatus, HospitalPlan, PlanBed } from '../data/hospital.model';
import { PlanComponent } from './plan.component';

const bed = (id: number, code: string, status: BedStatus, over: Partial<PlanBed> = {}): PlanBed => ({ id, code, service: 'hosp', room: 'Chambre 101', status, block_reason: null, stay: null, reserved: null, ...over });
const PLAN: HospitalPlan = {
  services: [{ code: 'hosp', label: 'Hospitalisation', occupancy: 50, free: 1 }, { code: 'sc', label: 'Soins continus', occupancy: 0, free: 1 }],
  occupancy: 33, statuses: { libre: 'Libre', occupe: 'Occupé', nettoyage: 'En nettoyage', reserve: 'Réservé', bloque: 'Bloqué' },
  beds: [bed(1, '101 A', 'occupe', { stay: { id: 9, patient: 'DIALLO Bakary', code: 'MED-001042', day: 2, doctor: 'Dr Keïta' } }), bed(2, '101 B', 'libre'), bed(3, 'SC 1', 'libre', { service: 'sc', room: 'Soins continus' })],
  moves: [], doctors: [{ id: 1, name: 'Dr Keïta' }], transfer_reasons: ['Isolement'], expected_days: [2, 3],
};

describe('PlanComponent (plan des lits)', () => {
  let http: HttpTestingController;
  let page: {
    rooms: () => { name: string; beds: PlanBed[] }[]; service: { set: (s: string) => void }; admission: () => { bed: PlanBed; motif: string } | null; transfer: () => { from: PlanBed; to: PlanBed } | null;
    candidates: () => PlanBed[]; click: (b: PlanBed) => void; edit: (p: object) => void; dragStart: (b: PlanBed, e: DragEvent) => void; drop: (b: PlanBed, e: DragEvent) => void; title: (b: PlanBed) => string;
  };

  function open(permissions: string[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } }] });
    http = TestBed.inject(HttpTestingController);
    const component = TestBed.createComponent(PlanComponent).componentInstance;
    http.expectOne('/api/hospital/plan').flush(PLAN);
    page = component as unknown as typeof page;
  }

  afterEach(() => http.verify());
  const evt = () => ({ preventDefault: () => undefined, dataTransfer: null }) as unknown as DragEvent;

  it('affiche les lits du service choisi, groupés par chambre', () => {
    open([]);
    expect(page.rooms().map((r) => r.beds.map((b) => b.code))).toEqual([['101 A', '101 B']]);

    page.service.set('sc');
    expect(page.rooms().map((r) => r.beds.map((b) => b.code))).toEqual([['SC 1']]);
  });

  it('un lit occupé porte le nom du patient, un lit libre son état', () => {
    open([]);
    expect(page.title(PLAN.beds[0])).toBe('DIALLO Bakary');
    expect(page.title(PLAN.beds[1])).toBe('Libre');
  });

  it('le clic sur un lit libre ouvre l’admission seulement avec le droit de créer', () => {
    open([]);
    page.click(PLAN.beds[1]);
    expect(page.admission()).toBeNull();

    TestBed.resetTestingModule();
    open(['hospitalisation.creer']);
    page.click(PLAN.beds[1]);
    expect(page.admission()?.bed.code).toBe('101 B');
    expect(page.candidates().map((b) => b.code)).toEqual(['101 B']); // lits libres du même service
  });

  it('glisser un patient vers un lit libre ouvre le transfert, mais pas vers un lit occupé ni sans le droit de modifier', () => {
    open(['hospitalisation.modifier']);
    page.dragStart(PLAN.beds[0], evt());
    page.drop(PLAN.beds[0], evt());
    expect(page.transfer()).toBeNull();

    page.dragStart(PLAN.beds[0], evt());
    page.drop(PLAN.beds[1], evt());
    expect(page.transfer()).toMatchObject({ from: { code: '101 A' }, to: { code: '101 B' } });
  });

  it('sans le droit de modifier, le glisser-déposer ne transfère rien', () => {
    open(['hospitalisation.voir']);
    page.dragStart(PLAN.beds[0], evt());
    page.drop(PLAN.beds[1], evt());
    expect(page.transfer()).toBeNull();
  });
});
