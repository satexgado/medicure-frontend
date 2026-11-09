import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { ConnectivityService } from '../../../core/services/connectivity.service';
import { FieldTour, FieldVisit } from './field.model';
import { FieldStore } from './field.store';

const visit = (over: Partial<FieldVisit> = {}): FieldVisit => ({
  id: 5, n: 1, eta: '10:00', patient: { code: 'MED-003187', name: 'SANGARÉ Kadiatou', age: 34, sex: 'F', phone: '76 12 34 56' }, allergies: ['Pénicilline'],
  address: 'Malibougou, Kati', landmark: 'Près de la mosquée verte', motif: 'Soins', status: 'Affectée', zone: 'Kati centre', fee: 2000, suggested_acts: ['ACT-PANS'],
  coverage_label: null, quote: null, payment: null, report_done: false, ...over,
});
const TOUR: FieldTour = {
  staff: { name: 'Mariam Dembélé', role: 'Infirmière' }, visits: [visit()],
  acts: [{ code: 'ACT-PANS', label: 'Pansement simple', price: 3000 }, { code: 'ACT-INJ', label: 'Injection IM', price: 2500 }],
  modes: [{ label: 'Espèces', kind: 'cash' }, { label: 'Orange Money', kind: 'mobile' }],
};
const tick = () => new Promise((r) => setTimeout(r));

describe('FieldStore (visites hors ligne)', () => {
  let http: HttpTestingController;
  let store: FieldStore;
  let conn: ConnectivityService;
  const user = signal<{ id: number; name: string } | null>({ id: 7, name: 'Mariam Dembélé' });

  beforeEach(async () => {
    localStorage.clear();
    user.set({ id: 7, name: 'Mariam Dembélé' });
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { user, hasPermission: () => true } }] });
    http = TestBed.inject(HttpTestingController);
    conn = TestBed.inject(ConnectivityService);
    store = TestBed.inject(FieldStore);
    const loading = store.load();
    http.expectOne('/api/field/tour').flush(TOUR);
    await loading;
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('la première visite non terminée devient la visite courante et la fiche part des soins suggérés', () => {
    expect(store.cur()?.id).toBe(5);
    expect(store.draft(store.cur()!).acts).toEqual(['ACT-PANS']);
  });

  it('hors ligne : l’arrivée est gardée sur le téléphone, sans appel réseau, et la visite est marquée non synchronisée', async () => {
    conn.toggleSimulation();

    expect(await store.arrive(store.visits()[0])).toBe(true);

    expect(http.match(() => true)).toHaveLength(0);
    expect(store.visits()[0]).toMatchObject({ status: 'Sur place', unsynced: true });
    expect(store.pending()).toHaveLength(1);
  });

  it('hors ligne : la fiche est mise en file avec un identifiant, le total affiché est le brut estimé (soins + forfait)', async () => {
    conn.toggleSimulation();
    const v = store.visits()[0];
    store.patchDraft(v, { signature: 'data:image/png;base64,AAAA', observations: 'RAS' });

    expect(await store.finish(v)).toBe(true);

    const item = store.pending()[0];
    expect(item).toMatchObject({ kind: 'visit', url: '/field/visits/5/finish', userId: 7 });
    expect(item.body).toMatchObject({ acts: ['ACT-PANS'], observations: 'RAS', offline: true });
    expect(typeof item.body['client_uuid']).toBe('string');
    expect(store.visits()[0]).toMatchObject({ status: 'Réalisée', report_done: true, estimate: 5000 });
    expect(Object.keys(store.drafts())).toHaveLength(0);
  });

  it('en ligne : la fiche est envoyée tout de suite et la réponse du serveur (montants de la caisse) remplace l’estimation', async () => {
    const v = store.visits()[0];
    store.patchDraft(v, { signature: 'data:image/png;base64,AAAA' });

    const sending = store.finish(v);
    await tick();
    const req = http.expectOne('/api/field/visits/5/finish');
    expect(req.request.body).toMatchObject({ offline: false, acts: ['ACT-PANS'] });
    req.flush(visit({ status: 'Réalisée', report_done: true, quote: { code: 'FAC-2610-0001', total: 5000, coverage: 3500, due: 1500, paid: 0, coverage_label: 'AMO / CANAM 70 %' } }));
    await sending;

    expect(store.visits()[0].quote?.due).toBe(1500);
    expect(store.pending()).toHaveLength(0);
  });

  it('un refus du serveur n’est pas mis en file : la saisie reste à corriger', async () => {
    const v = store.visits()[0];
    store.patchDraft(v, { signature: 'data:image/png;base64,AAAA' });

    const sending = store.finish(v);
    await tick();
    http.expectOne('/api/field/visits/5/finish').flush({ message: 'Cochez au moins un soin de la liste.' }, { status: 422, statusText: 'Unprocessable' });

    expect(await sending).toBe(false);
    expect(store.pending()).toHaveLength(0);
    expect(store.visits()[0].status).toBe('Affectée');
  });

  it('à la déconnexion, la tournée téléchargée (adresses, allergies) ne reste pas sur le téléphone', async () => {
    const downloading = store.download();
    await tick();
    http.expectOne('/api/field/tour').flush(TOUR);
    await downloading;
    expect(localStorage.getItem('medicure.field.tour')).not.toBeNull();

    user.set(null);
    TestBed.tick();

    expect(localStorage.getItem('medicure.field.tour')).toBeNull();
    expect(store.tour()).toBeNull();
  });
});
