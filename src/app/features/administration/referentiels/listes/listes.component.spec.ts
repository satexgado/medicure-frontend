import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../../core/services/auth.service';
import { ReferenceListRow } from '../data/reference.model';
import { ListesComponent } from './listes.component';

const row = (over: Partial<ReferenceListRow>): ReferenceListRow => ({
  key: 'pharmacy.inventory_reasons', group: 'Pharmacie', label: "Motifs d'écart d'inventaire", kind: 'list', len: 60, keep: ['Péremption', 'Casse'],
  value: ['Péremption', 'Casse', 'Retour'], default: ['Péremption', 'Casse', 'Retour'], edited: false, ...over,
});

describe('ListesComponent', () => {
  let http: HttpTestingController;
  let page: {
    draft: (r: ReferenceListRow) => string[]; dirty: (r: ReferenceListRow) => boolean; isKept: (r: ReferenceListRow, i: string) => boolean;
    typing: (r: ReferenceListRow, t: string) => void; add: (r: ReferenceListRow) => void; remove: (r: ReferenceListRow, i: string) => void; save: (r: ReferenceListRow) => void;
  };

  function open(rows: ReferenceListRow[]) {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: () => true } }] });
    http = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(ListesComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/reference/lists').flush(rows);
  }

  afterEach(() => http.verify());

  it('ajoute un libellé au brouillon sans doublon ni envoi avant « Enregistrer »', () => {
    const r = row({});
    open([r]);
    page.typing(r, '  Vol  ');
    page.add(r);
    expect(page.draft(r)).toEqual(['Péremption', 'Casse', 'Retour', 'Vol']);
    expect(page.dirty(r)).toBe(true);
    page.typing(r, 'vol');
    page.add(r);
    expect(page.draft(r).length).toBe(4);   // « vol » existe déjà, quelle que soit la casse
  });

  it('marque les libellés utilisés par l’application et envoie la liste entière à l’enregistrement', () => {
    const r = row({});
    open([r]);
    expect(page.isKept(r, 'Casse')).toBe(true);
    expect(page.isKept(r, 'Retour')).toBe(false);
    page.remove(r, 'Retour');
    page.save(r);
    const req = http.expectOne('/api/reference/lists');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ key: 'pharmacy.inventory_reasons', value: ['Péremption', 'Casse'] });
    req.flush([row({ value: ['Péremption', 'Casse'], edited: true })]);
    http.expectOne('/api/choices').flush({ nursing: { non_fait: [], reporte: [], cibles: [], postpone_delays: [] }, medical: { act_types: [], document_types: [] } });
  });
});
