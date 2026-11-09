import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { MatrixRow, RoleView } from '../data/admin.model';
import { RolesComponent } from './roles.component';

const cells = (voir: boolean, creer = false) => ({ voir, creer, modifier: false, valider: false, exporter: false });
const role = (over: Partial<RoleView> = {}): RoleView => ({
  id: 1, name: 'Infirmier', description: null, requires_mfa: false, full_access: false, is_administrative: false, users: 2,
  matrix: [
    { module: 'agenda', label: 'Agenda et RDV', locked: false, cells: cells(true) },
    { module: 'dossier_medical', label: 'Dossier médical', locked: true, cells: cells(false) },
  ], ...over,
});

describe('RolesComponent (règles de la matrice)', () => {
  let http: HttpTestingController;
  let page: { draft: () => MatrixRow[]; dirty: () => boolean; toggle: (r: MatrixRow, a: 'voir' | 'creer') => void };

  function open(r: RoleView, permissions = ['administration.modifier']) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p), user: signal(null) } }],
    });
    http = TestBed.inject(HttpTestingController);
    const component = TestBed.createComponent(RolesComponent).componentInstance;
    http.expectOne('/api/admin/roles').flush([r]);
    page = component as unknown as typeof page;
  }

  afterEach(() => http.verify());

  it('cocher une action coche aussi « Voir »', () => {
    open(role({ matrix: [{ module: 'agenda', label: 'Agenda', locked: false, cells: cells(false) }] }));

    page.toggle(page.draft()[0], 'creer');

    expect(page.draft()[0].cells).toMatchObject({ voir: true, creer: true });
    expect(page.dirty()).toBe(true);
  });

  it('décocher « Voir » décoche toutes les actions du module', () => {
    open(role({ matrix: [{ module: 'agenda', label: 'Agenda', locked: false, cells: cells(true, true) }] }));

    page.toggle(page.draft()[0], 'voir');

    expect(Object.values(page.draft()[0].cells).every((v) => v === false)).toBe(true);
  });

  it('ne modifie jamais un module verrouillé (profil administratif) ni un profil à accès complet', () => {
    open(role());
    page.toggle(page.draft()[1], 'voir');
    expect(page.draft()[1].cells.voir).toBe(false);
    expect(page.dirty()).toBe(false);
  });

  it('sans droit de modification, la matrice reste en lecture seule', () => {
    open(role(), []);
    page.toggle(page.draft()[0], 'creer');
    expect(page.dirty()).toBe(false);
  });
});
