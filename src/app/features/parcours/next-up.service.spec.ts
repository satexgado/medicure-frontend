import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { flowRefreshInterceptor, movesPatients } from '../../core/interceptors/flow-refresh.interceptor';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { FlowBoard, FlowChip, FlowNext } from './flow.model';
import { FlowStore } from './flow.store';
import { NEXT_DEBOUNCE_MS, NextUpService } from './next-up.service';

@Component({ template: '' })
class BlankComponent {}

const chip = (over: Partial<FlowChip> = {}): FlowChip => ({ patient_code: 'MED-003187', name: 'SANGARÉ K.', sex: 'F', age: 34, since: '09:40', minutes: 20, late: false, hint: 'règlement', kind: 'invoice', ref: 'FAC-1', state: null, ticket: null, called_at: null, ...over });
const entry = (over: Partial<FlowNext> = {}): FlowNext => ({ ...chip(), station: 'caisse', station_label: 'Caisse', ...over });
const A = entry();
const B = entry({ patient_code: 'MED-001042', name: 'KONÉ A.', ref: 'FAC-2', minutes: 12 });
const board = (next: FlowNext[], on = true): FlowBoard => ({
  generated_at: '10:00', bottleneck: null, next_on: on, next,
  lanes: [{ key: 'caisse', label: 'Caisse', delay: 15, mine: true, callable: true, stale: 0, count: next.length, oldest: 0, late: 0, chips: next }],
});

describe('« Suivant » : le prochain patient à mon poste', () => {
  let http: HttpTestingController;
  let router: Router;
  let next: NextUpService;
  let store: FlowStore;
  const user = signal<object | null>({ id: 1 });
  const locked = signal(false);

  function setup(perms: Permission[] = [Permission.CaisseVoir, Permission.CaisseCreer]): void {
    user.set({ id: 1 });
    locked.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([flowRefreshInterceptor])), provideHttpClientTesting(),
        provideRouter([{ path: '**', component: BlankComponent }]),
        { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p), user, locked } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    store = TestBed.inject(FlowStore);
    next = TestBed.inject(NextUpService);
  }

  function load(b: FlowBoard): void {
    store.load();
    http.expectOne('/api/flow').flush(b);
    TestBed.tick();
  }

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  it('garde l’ordre du serveur et ne propose que les patients dont on peut ouvrir l’écran', () => {
    setup();
    load(board([A, B, entry({ station: 'attente', station_label: 'Attente médecin', patient_code: 'MED-000877', kind: null, ref: null })]));

    expect(next.enabled()).toBe(true);
    expect(next.queue().map((e) => e.name)).toEqual(['SANGARÉ K.', 'KONÉ A.']); // l'attente : pas le droit d'ouvrir le dossier
    expect(next.first()?.action.label).toBe('Encaisser');
  });

  it('sans poste où agir, il n’y a pas de bouton', () => {
    setup([Permission.CaisseVoir]);
    load(board([], false));
    expect(next.enabled()).toBe(false);
  });

  it('« Passer » propose le patient d’après sans rien écrire, et s’oublie à la déconnexion', () => {
    setup();
    load(board([A, B]));
    next.skip(next.first()!);
    expect(next.first()?.name).toBe('KONÉ A.');
    http.expectNone(() => true);

    user.set(null);
    TestBed.tick();
    expect(next.queue()).toHaveLength(2);
  });

  it('le patient de l’écran ouvert n’est pas « le suivant » ; quand il quitte sa station, l’étape est terminée', async () => {
    setup();
    load(board([A, B]));
    next.go(next.first()!);
    await router.navigateByUrl('/caisse/jour?facture=FAC-1');
    TestBed.tick();

    expect(next.first()?.name).toBe('KONÉ A.');
    expect(next.done()).toBeNull();

    load(board([B])); // la facture FAC-1 est réglée : SANGARÉ a quitté la caisse
    expect(next.done()).toEqual({ name: 'SANGARÉ K.' });
    expect(next.first()?.name).toBe('KONÉ A.');

    await router.navigateByUrl('/caisse/jour?facture=FAC-2');
    TestBed.tick();
    expect(next.done()).toBeNull(); // autre écran : le constat ne vaut plus
    expect(next.first()).toBeNull();
  });

  it('l’écran change d’onglet après l’enregistrement : c’est toujours le même patient, l’étape est bien constatée', async () => {
    setup([Permission.DossierMedicalVoir, Permission.DossierMedicalModifier]);
    const N = entry({ station: 'accueil', station_label: 'Accueil · constantes', kind: null, ref: null, hint: 'constantes' });
    const lanes = (chips: FlowNext[]) => [{ key: 'accueil', label: 'Accueil · constantes', delay: 15, mine: true, callable: true, stale: 0, count: chips.length, oldest: 0, late: 0, chips }];
    load({ ...board([N]), lanes: lanes([N]) });
    await router.navigateByUrl('/infirmier/patient/MED-003187?onglet=constantes&from=parcours');
    TestBed.tick();
    await router.navigateByUrl('/infirmier/patient/MED-003187?onglet=courbes');
    TestBed.tick();
    load({ ...board([]), lanes: lanes([]) });

    expect(next.done()).toEqual({ name: 'SANGARÉ K.' });
  });

  it('un écran de liste ne désigne aucun patient : jamais d’« étape terminée » devinée', async () => {
    setup([Permission.PharmacieVoir, Permission.PharmacieCreer]);
    const P = entry({ station: 'pharmacie', station_label: 'Pharmacie', kind: null, ref: null, hint: 'ordonnance' });
    load({ ...board([P]), lanes: [{ key: 'pharmacie', label: 'Pharmacie', delay: 20, mine: true, callable: true, stale: 0, count: 1, oldest: 0, late: 0, chips: [P] }] });
    await router.navigateByUrl('/pharmacie/dispensation');
    TestBed.tick();
    load({ ...board([]), lanes: [{ key: 'pharmacie', label: 'Pharmacie', delay: 20, mine: true, callable: true, stale: 0, count: 0, oldest: 0, late: 0, chips: [] }] });

    expect(next.done()).toBeNull();
  });

  it('une écriture réussie du personnel relit le parcours une seule fois ; ni une lecture, ni le portail, ni la session', () => {
    setup();
    load(board([A]));
    vi.useFakeTimers();
    const client = TestBed.inject(HttpClient);

    client.get('/api/cash/queue').subscribe();
    client.post('/api/portal/bills/FAC-1/pay', {}).subscribe();
    client.post('/api/logout', {}).subscribe();
    http.expectOne('/api/cash/queue').flush([]);
    http.expectOne('/api/portal/bills/FAC-1/pay').flush({});
    http.expectOne('/api/logout').flush({});
    vi.advanceTimersByTime(NEXT_DEBOUNCE_MS * 2);
    http.expectNone('/api/flow');

    client.post('/api/cash/invoices/1/pay', {}).subscribe();
    client.post('/api/cash/invoices/1/receipt', {}).subscribe();
    http.expectOne('/api/cash/invoices/1/pay').flush({});
    http.expectOne('/api/cash/invoices/1/receipt').flush({});
    vi.advanceTimersByTime(NEXT_DEBOUNCE_MS);
    http.expectOne('/api/flow').flush(board([]));

    // Une écriture refusée ne relit rien.
    client.post('/api/cash/invoices/2/pay', {}).subscribe({ error: () => undefined });
    http.expectOne('/api/cash/invoices/2/pay').flush({ message: 'non' }, { status: 422, statusText: 'x' });
    vi.advanceTimersByTime(NEXT_DEBOUNCE_MS * 2);
    http.expectNone('/api/flow');
  });

  it('la règle « cette écriture déplace-t-elle un patient ? »', () => {
    expect(movesPatients('POST', '/api/cash/invoices/1/pay')).toBe(true);
    expect(movesPatients('GET', '/api/cash/queue')).toBe(false);
    expect(movesPatients('POST', '/api/portal/appointments')).toBe(false);
    expect(movesPatients('POST', '/api/me/notifications/read')).toBe(false);
    expect(movesPatients('POST', '/api/unlock')).toBe(false);
  });
});
