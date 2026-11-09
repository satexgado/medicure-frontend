import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HomeStaff, TourSlot, VisitRow } from '../data/home.model';
import { HomeCareStore } from '../data/home.store';
import { AssignDrawerComponent } from './assign-drawer.component';

const row = (over: Partial<VisitRow> = {}): VisitRow => ({
  id: 10, patient: { code: 'MED-000010', nom_complet: 'KEÏTA Aïssata', phone: '78 21 09 64' }, has_portal: true, motif: 'Soins', address: 'Malibougou', landmark: null, gps_shared: false,
  channel: 'Portail', received_at: '08:10', distance_km: null, zone: { id: 1, name: 'Kati centre', color: '#0F6B5C', delay: '1 h' }, fee: 2000, status: 'Nouvelle', staff: null,
  route_order: null, eta: null, refuse_reason: null, needs_call: false, ...over,
});
const stop = (id: number, order: number) => ({ id, patient: `Patient ${id}`, address: `Adresse ${id}`, order, eta: '10:00', status: 'Affectée' as const });
const staff: HomeStaff[] = [
  { id: 1, name: 'Mariam Dembélé', role: 'Infirmière', count: 2, tour: [stop(1, 1), stop(2, 2)] },
  { id: 2, name: 'Ibrahim Diarra', role: 'Infirmier', count: 0, tour: [] },
];
const slots: TourSlot[] = [{ from: '09:30', to: '10:30', eta: '10:00' }, { from: '10:20', to: '11:20', eta: '10:50' }, { from: '11:10', to: '12:10', eta: '11:40' }];

describe('AssignDrawerComponent (tournée et créneau)', () => {
  let http: HttpTestingController;
  let page: { ids: () => number[]; window: () => string; choose: (id: number) => void; move: (i: number, d: number) => void; lines: () => { eta: string; isNew: boolean }[] };

  function open(r: VisitRow) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HomeCareStore] });
    http = TestBed.inject(HttpTestingController);
    const ref = TestBed.createComponent(AssignDrawerComponent);
    (ref.componentRef as ComponentRef<AssignDrawerComponent>).setInput('row', r);
    ref.detectChanges();
    http.expectOne('/api/home/staff').flush({ staff, slots });
    page = ref.componentInstance as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('place la nouvelle visite en dernier dans la tournée du soignant choisi, avec le créneau du serveur', () => {
    open(row());

    expect(page.ids()).toEqual([1, 2, 10]);
    expect(page.window()).toBe('entre 11:10 et 12:10');
    expect(page.lines().map((l) => l.eta)).toEqual(['10:00', '10:50', '11:40']);
  });

  it('changer de soignant repart de sa propre tournée', () => {
    open(row());

    page.choose(2);

    expect(page.ids()).toEqual([10]);
    expect(page.window()).toBe('entre 09:30 et 10:30');
  });

  it("monter la visite change son ordre et son créneau, sans sortir de la tournée", () => {
    open(row());

    page.move(2, -1);
    expect(page.ids()).toEqual([1, 10, 2]);
    expect(page.window()).toBe('entre 10:20 et 11:20');

    page.move(0, -1); // déjà en tête : rien ne bouge
    expect(page.ids()).toEqual([1, 10, 2]);
  });

  it('une visite déjà affectée garde sa place dans la tournée de son soignant', () => {
    open(row({ id: 1, status: 'Affectée', staff: { id: 1, name: 'Mariam Dembélé' } }));

    expect(page.ids()).toEqual([1, 2]);
  });
});
