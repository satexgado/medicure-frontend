import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { ConnectivityService } from '../../../core/services/connectivity.service';
import { NurseTask } from './nursing.model';
import { NursingStore } from './nursing.store';
import { OfflineQueueService } from './offline-queue.service';

const TASK: NurseTask = {
  id: 7, time: '08:00', scheduled_at: '2026-10-29 08:00', patient: { code: 'MED-001042', nom_complet: 'DIALLO Bakary', room: 'Ch. 3 B', allergies: [] },
  acte: 'Ceftriaxone 1 g IV', note: null, prescriber: 'Dr Keïta', status: 'À faire', late_minutes: 72, by: null, at: null, reason: null, rescheduled_to: null,
};
const tick = () => new Promise((r) => setTimeout(r));

describe('NursingStore (saisies hors ligne)', () => {
  let http: HttpTestingController;
  let store: NursingStore;
  let conn: ConnectivityService;
  let queue: OfflineQueueService;
  const user = signal<{ id: number; name: string } | null>({ id: 1, name: 'Ibrahim Diarra' });

  beforeEach(async () => {
    localStorage.clear();
    user.set({ id: 1, name: 'Ibrahim Diarra' });
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { user, hasPermission: () => true } }],
    });
    http = TestBed.inject(HttpTestingController);
    conn = TestBed.inject(ConnectivityService);
    queue = TestBed.inject(OfflineQueueService);
    store = TestBed.inject(NursingStore);

    const loading = store.loadTasks();
    http.expectOne('/api/nurse/tasks').flush({ now: { date: '2026-10-29', time: '09:12' }, tasks: [TASK] });
    await loading;
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    localStorage.clear();
  });

  const goOffline = () => conn.toggleSimulation();

  it('un refus de droit (403) est signalé comme tel : pas de faux échec de connexion, la liste reste vide', async () => {
    const loading = store.loadPatients();
    http.expectOne('/api/nurse/patients').flush({ message: 'refusé' }, { status: 403, statusText: 'Forbidden' });
    await loading;

    expect(store.denied()).toBe(true);
    expect(store.failed()).toBe(false);
    expect(store.patients()).toEqual([]);

    // Dès qu’une lecture réussit, le refus disparaît.
    const again = store.loadPatients();
    http.expectOne('/api/nurse/patients').flush([]);
    await again;
    expect(store.denied()).toBe(false);
  });

  it('hors ligne : le soin est gardé sur la tablette et marqué non synchronisé, sans appel réseau', async () => {
    goOffline();
    expect(conn.online()).toBe(false);

    expect(await store.markDone(store.tasks()[0])).toBe(true);

    expect(http.match(() => true)).toHaveLength(0);
    expect(store.tasks()[0]).toMatchObject({ status: 'Fait', by: 'I. Diarra', unsynced: true });
    expect(store.pendingCount()).toBe(1);
    expect(JSON.parse(localStorage.getItem('medicure.nursing.queue') ?? '[]')).toHaveLength(1);
  });

  it('retour du réseau : la saisie est rejouée avec le même identifiant, l\'heure du geste et le drapeau hors ligne', async () => {
    goOffline();
    await store.markNotDone(store.tasks()[0], 'Refus du patient', 'a mal au cœur');
    const queued = queue.items()[0];

    goOffline();
    TestBed.tick();
    const req = http.expectOne('/api/care-tasks/7/not-done');
    expect(req.request.body).toMatchObject({
      client_uuid: queued.uuid, offline: true, reason: 'Refus du patient', detail: 'a mal au cœur', performed_at: queued.body['performed_at'],
    });
    req.flush({ id: 7, status: 'Non fait', by: 'I. Diarra', at: '09:12', reason: 'Refus du patient · a mal au cœur', rescheduled_to: null });
    await tick();
    for (const url of ['/api/nurse/tasks', '/api/nurse/patients', '/api/nurse/transmissions', '/api/sync-conflicts']) http.expectOne(url).flush(url === '/api/nurse/tasks' ? { now: { date: '2026-10-29', time: '09:13' }, tasks: [TASK] } : []);
    await tick();

    expect(store.pendingCount()).toBe(0);
    expect(queue.items()).toHaveLength(0);
  });

  it('un conflit renvoyé par le serveur sort de la file (la saisie est conservée côté serveur)', async () => {
    goOffline();
    await store.markDone(store.tasks()[0]);

    goOffline();
    TestBed.tick();
    http.expectOne('/api/care-tasks/7/done').flush({ message: 'conflit', conflict: { id: 1 } }, { status: 409, statusText: 'Conflict' });
    await tick();
    for (const url of ['/api/nurse/tasks', '/api/nurse/patients', '/api/nurse/transmissions', '/api/sync-conflicts']) http.expectOne(url).flush(url === '/api/nurse/tasks' ? { now: { date: '2026-10-29', time: '09:13' }, tasks: [TASK] } : []);
    await tick();

    expect(queue.items()).toHaveLength(0);
    expect(store.lastSynced()).toBe(1);
  });

  it('une saisie refusée reste dans le journal des échecs, jamais perdue en silence', async () => {
    goOffline();
    await store.markDone(store.tasks()[0]);

    goOffline();
    TestBed.tick();
    http.expectOne('/api/care-tasks/7/done').flush({ message: "L'heure du geste est dans le futur." }, { status: 422, statusText: 'Unprocessable' });
    await tick();
    for (const url of ['/api/nurse/tasks', '/api/nurse/patients', '/api/nurse/transmissions', '/api/sync-conflicts']) http.expectOne(url).flush(url === '/api/nurse/tasks' ? { now: { date: '2026-10-29', time: '09:13' }, tasks: [TASK] } : []);
    await tick();

    expect(store.pendingCount()).toBe(0);
    expect(store.failures()).toHaveLength(1);
    expect(store.failures()[0].error).toBe("L'heure du geste est dans le futur.");
  });

  it('la saisie d\'un autre soignant n\'est jamais envoyée sous le compte courant', async () => {
    goOffline();
    await store.markDone(store.tasks()[0]);

    user.set({ id: 2, name: 'Mariam Dembélé' });
    goOffline();
    TestBed.tick();
    await tick();

    expect(http.match(() => true)).toHaveLength(0);
    expect(store.pendingCount()).toBe(0);
    expect(queue.items()).toHaveLength(1);
  });

  it('en ligne mais serveur injoignable : la saisie bascule en file au lieu d\'être perdue', async () => {
    const result = store.markDone(store.tasks()[0]);
    http.expectOne('/api/care-tasks/7/done').error(new ProgressEvent('error'), { status: 0 });

    expect(await result).toBe(true);
    expect(queue.items()).toHaveLength(1);
    expect(conn.online()).toBe(false);
  });

  it('en ligne : une saisie refusée affiche le motif du serveur et ne met rien en file', async () => {
    const result = store.markDone(store.tasks()[0]);
    http.expectOne('/api/care-tasks/7/done').flush({ message: 'Ce soin est déjà « Fait ».' }, { status: 422, statusText: 'Unprocessable' });
    await tick();
    http.expectOne('/api/nurse/tasks').flush({ now: { date: '2026-10-29', time: '09:13' }, tasks: [{ ...TASK, status: 'Fait' }] });

    expect(await result).toBe(false);
    expect(queue.items()).toHaveLength(0);
  });
});
