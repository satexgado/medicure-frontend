import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, UrlTree, provideRouter } from '@angular/router';
import { Permission } from '../models/auth/permission.enum';
import { AuthUser } from '../services/auth.service';
import { authGuard, permissionGuard } from './permission.guard';

const user = (permissions: string[]): AuthUser => ({
  id: 1, name: 'Test', login: 'test', fonction: null, service: null, roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false,
});

describe('guards', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  async function run(guard: typeof authGuard, permissions: Permission[], me: AuthUser | null) {
    const route = { data: { permissions } } as unknown as ActivatedRouteSnapshot;
    const result = TestBed.runInInjectionContext(() => guard(route, {} as never)) as Promise<boolean | UrlTree>;
    await Promise.resolve();
    const req = http.expectOne('/api/me');
    if (me) req.flush(me);
    else req.flush(null, { status: 401, statusText: 'Unauthorized' });
    return result;
  }

  const path = (r: boolean | UrlTree) => (r instanceof UrlTree ? TestBed.inject(Router).serializeUrl(r) : r);

  it('redirige vers la connexion sans session (régression : inject() après await)', async () => {
    expect(path(await run(authGuard, [], null))).toBe('/connexion');
    TestBed.inject(HttpTestingController).verify();
  });

  it('laisse passer une session ouverte', async () => {
    expect(path(await run(authGuard, [], user([])))).toBe(true);
  });

  it('refuse une route sans la permission requise, même avec une session', async () => {
    const result = await run(permissionGuard, [Permission.PatientMerge], user([Permission.DossierAdminVoir]));
    expect(path(result)).toBe('/acces-refuse');
  });

  it('accepte une route dont une des permissions est détenue', async () => {
    const result = await run(permissionGuard, [Permission.PatientMerge, Permission.DossierAdminVoir], user([Permission.DossierAdminVoir]));
    expect(path(result)).toBe(true);
  });

  it('redirige vers la connexion quand la route protégée est ouverte sans session', async () => {
    expect(path(await run(permissionGuard, [Permission.DossierAdminVoir], null))).toBe('/connexion');
  });
});
