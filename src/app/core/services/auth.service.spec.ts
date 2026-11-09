import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../models/auth/permission.enum';
import { AuthService, AuthUser } from './auth.service';

const user = (over: Partial<AuthUser>): AuthUser => ({
  id: 1, name: 'Test', login: 'test', fonction: null, service: null, roles: ['Rôle libre'],
  permissions: [], full_access: false, must_change_password: false, mfa_required: false, ...over,
});

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  async function bootWith(u: AuthUser | null): Promise<void> {
    const boot = auth.bootstrapSession();
    const req = http.expectOne('/api/me');
    if (u) req.flush(u);
    else req.flush(null, { status: 401, statusText: 'Unauthorized' });
    await boot;
  }

  it('teste les permissions détenues, pas le nom du rôle', async () => {
    await bootWith(user({ roles: ['Administrateur'], permissions: [Permission.AgendaVoir] }));
    expect(auth.hasPermission(Permission.AgendaVoir)).toBe(true);
    expect(auth.hasPermission(Permission.AgendaCreer)).toBe(false);
    expect(auth.hasAnyPermission([])).toBe(true);
    expect(auth.hasAnyPermission([Permission.CaisseVoir, Permission.AgendaVoir])).toBe(true);
  });

  it("accorde tout à un rôle d'accès complet", async () => {
    await bootWith(user({ full_access: true }));
    expect(auth.hasPermission(Permission.CaisseExporter)).toBe(true);
  });

  it('reste déconnecté sur une 401', async () => {
    await bootWith(null);
    expect(auth.isAuthenticated()).toBe(false);
    expect(auth.ready()).toBe(true);
  });
});
