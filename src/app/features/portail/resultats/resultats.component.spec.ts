import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PortailResultatsComponent } from './resultats.component';

const SUMMARY = { results_active: false, identity_verified: true, new_results: 0, documents: 0, unpaid_bills: 0, relatives: 0 };

describe('PortailResultatsComponent (activation)', () => {
  let http: HttpTestingController;
  let page: { codeOk: () => boolean; code: { set: (v: string) => void }; activate: () => void; results: () => unknown };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    const component = TestBed.createComponent(PortailResultatsComponent).componentInstance;
    http.expectOne('/api/portal/summary').flush(SUMMARY);
    page = component as unknown as typeof page;
  });

  afterEach(() => http.verify());

  it('le bouton n’est actif qu’avec un code complet (6 caractères, tirets et espaces ignorés)', () => {
    page.code.set('4K7');
    expect(page.codeOk()).toBe(false);
    page.code.set('4k7-29p');
    expect(page.codeOk()).toBe(true);
    page.code.set('4K7 29');
    expect(page.codeOk()).toBe(false);
  });

  it('activer envoie le code puis recharge l’état : les résultats se chargent une fois l’accès actif', () => {
    page.code.set('4K7-29P');

    page.activate();
    const req = http.expectOne('/api/portal/activate');
    expect(req.request.body).toEqual({ code: '4K7-29P' });
    req.flush({ activated: true });

    http.expectOne('/api/portal/summary').flush({ ...SUMMARY, results_active: true });
    http.expectOne('/api/portal/results').flush([{ id: 'DEM-0211-9000', title: 'NFS', date: '02/11/2026', prescriber: 'Dr Keïta', is_new: true }]);
    http.expectOne('/api/portal/imaging').flush([]);
    expect(page.results()).toHaveLength(1);
  });

  it('un code refusé ne recharge rien et laisse le formulaire en place', () => {
    page.code.set('AAA-AAA');

    page.activate();
    http.expectOne('/api/portal/activate').flush({ message: 'Code invalide ou expiré.' }, { status: 422, statusText: 'Unprocessable' });

    expect(page.results()).toBeNull();
    expect(page.codeOk()).toBe(true);
  });
});
