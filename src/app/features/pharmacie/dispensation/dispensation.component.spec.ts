import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { PrescriptionDetail, PrescriptionLineView } from '../data/pharmacy.model';
import { PharmacyDispensationComponent } from './dispensation.component';

const line = (over: Partial<PrescriptionLineView> = {}): PrescriptionLineView => ({
  id: 1, name: 'Paracétamol', form: 'Comprimé', dose: '500 mg', posology: '2 cp 3 fois par jour, 5 jours', in_catalog: true, prescribed: 30, given: 0, rest: 30, open: true, unit_price: 25,
  allergy: null, no_stock: false, other_stock: 0,
  lots: [{ id: 11, lot: 'L2304', quantity: 600, expires: '12/2026', fefo: true }, { id: 12, lot: 'L2411', quantity: 600, expires: '06/2027', fefo: false }], ...over,
});
const detail = (lines: PrescriptionLineView[]): PrescriptionDetail => ({ id: 7, patient: { code: 'MED-003187', name: 'SANGARÉ Kadiatou' }, prescriber: 'Dr Keïta', when: '02/11 · 09:38', place: 'Consultation', lines });

describe('PharmacyDispensationComponent (règles de délivrance)', () => {
  let http: HttpTestingController;
  let page: {
    items: () => { line: PrescriptionLineView; lot: number | null; qty: number }[]; total: () => number; lotOf: (l: PrescriptionLineView) => number | null;
    restText: (l: PrescriptionLineView) => { text: string; tone: string }; setQty: (l: PrescriptionLineView, v: string) => void; pickLot: (l: PrescriptionLineView, id: number) => void;
  };

  function open(lines: PrescriptionLineView[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: () => true } }] });
    http = TestBed.inject(HttpTestingController);
    const component = TestBed.createComponent(PharmacyDispensationComponent).componentInstance;
    http.expectOne('/api/pharmacy/prescriptions').flush([{ id: 7, patient: { code: 'MED-003187', name: 'SANGARÉ Kadiatou' }, prescriber: 'Dr Keïta', when: '02/11 · 09:38', place: 'Consultation', status: 'En attente' }]);
    http.expectOne('/api/pharmacy/counts').flush({ prescriptions: 1, low: 0 });
    http.expectOne('/api/pharmacy/prescriptions/7').flush(detail(lines));
    page = component as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('propose le premier lot à périmer (FEFO) et la quantité restante à délivrer', () => {
    open([line()]);
    const l = detail([line()]).lines[0];

    expect(page.lotOf(l)).toBe(11);
    expect(page.items()).toMatchObject([{ lot: 11, qty: 30 }]);
    expect(page.total()).toBe(750);
  });

  it('un autre lot peut être choisi, la quantité saisie remplace la proposition', () => {
    open([line()]);
    const l = detail([line()]).lines[0];

    page.pickLot(l, 12);
    page.setQty(l, '20');

    expect(page.items()).toMatchObject([{ lot: 12, qty: 20 }]);
    expect(page.restText(l)).toEqual({ text: 'Reste à délivrer après : 10', tone: 'warn' });
  });

  it('signale une quantité qui dépasse la prescription et une prescription complète', () => {
    open([line()]);
    const l = detail([line()]).lines[0];

    page.setQty(l, '31');
    expect(page.restText(l)).toEqual({ text: 'Dépasse la prescription', tone: 'bad' });
    page.setQty(l, '30');
    expect(page.restText(l)).toEqual({ text: 'Prescription complète', tone: 'ok' });
  });

  it('ne délivre ni une ligne en rupture, ni une ligne avec allergie, ni une ligne déjà complète', () => {
    open([line({ id: 1, lots: [], no_stock: true }), line({ id: 2, allergy: { substance: 'Pénicilline' } }), line({ id: 3, open: false, rest: 0, given: 30 }), line({ id: 4 })]);

    expect(page.items().map((x) => x.line.id)).toEqual([4]);
  });

  it('quantité à l’appréciation du pharmacien quand la posologie n’est pas lisible : rien ne part sans quantité', () => {
    open([line({ id: 9, prescribed: null, rest: null })]);
    const l = detail([line({ id: 9, prescribed: null, rest: null })]).lines[0];

    expect(page.items()).toHaveLength(0);
    expect(page.restText(l).tone).toBe('warn');
    page.setQty(l, '2');
    expect(page.items()).toMatchObject([{ qty: 2 }]);
  });
});
