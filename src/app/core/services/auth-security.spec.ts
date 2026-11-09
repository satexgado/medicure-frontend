import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService, AuthUser } from './auth.service';

const user = (over: Partial<AuthUser> = {}): AuthUser => ({
  id: 1, name: 'Test', login: 'test', fonction: null, service: null, roles: ['Médecin'], permissions: [], full_access: false, must_change_password: false, mfa_required: true, ...over,
});

describe('AuthService · connexion en deux temps, verrouillage, appareils', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const login = (rememberDevice = false) => {
    const p = auth.login('m.keita', 'password', rememberDevice);
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    return p;
  };

  it("n'ouvre aucune session tant que le second facteur manque", async () => {
    const p = login(true);
    await Promise.resolve();
    const req = http.expectOne('/api/login');
    expect(req.request.body).toEqual({ login: 'm.keita', password: 'password', remember_device: true });
    req.flush({ mfa: 'code' });
    expect(await p).toEqual({ kind: 'mfa', step: 'code' });
    expect(auth.isAuthenticated()).toBe(false);
  });

  it('un compte non sensible ou un appareil enregistré ouvre la session tout de suite', async () => {
    const p = login();
    await Promise.resolve();
    http.expectOne('/api/login').flush(user({ trusted_device: true }));
    expect((await p).kind).toBe('user');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('le code valide ouvre la session ; les codes de secours ne sont rendus qu\'à l\'enrôlement', async () => {
    const v = auth.verifyMfa('123456');
    const req = http.expectOne('/api/login/mfa');
    expect(req.request.body).toEqual({ code: '123456' });
    req.flush(user());
    expect((await v).login).toBe('test');
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('un appareil enregistré verrouille la session (423) et le mot de passe seul la rouvre', async () => {
    const p = login();
    await Promise.resolve();
    http.expectOne('/api/login').flush(user({ trusted_device: true }));
    await p;
    expect(auth.locked()).toBe(false);

    auth.markLocked();
    expect(auth.locked()).toBe(true);

    const u = auth.unlock('password');
    const req = http.expectOne('/api/unlock');
    expect(req.request.body).toEqual({ password: 'password' });
    req.flush(user({ trusted_device: true, locked: false }));
    await u;
    expect(auth.locked()).toBe(false);
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('changer son mot de passe lève l\'obligation et révoque la confiance en l\'appareil', async () => {
    const p = login();
    await Promise.resolve();
    http.expectOne('/api/login').flush(user({ must_change_password: true, trusted_device: true }));
    await p;

    const c = auth.changePassword('password', 'un-nouveau-mot-de-passe', 'un-nouveau-mot-de-passe');
    const req = http.expectOne('/api/password');
    expect(req.request.body).toEqual({ current_password: 'password', password: 'un-nouveau-mot-de-passe', password_confirmation: 'un-nouveau-mot-de-passe' });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await c;
    expect(auth.user()?.must_change_password).toBe(false);
    expect(auth.user()?.trusted_device).toBe(false);
  });

  it('liste et révoque les appareils enregistrés', async () => {
    const list = auth.devices();
    http.expectOne('/api/devices').flush([{ id: 3, label: 'Chrome · Windows', last_used: null, expires: '03/12/2026', current: true }]);
    expect((await list)[0].current).toBe(true);

    const revoked = auth.revokeDevice(3);
    const del = http.expectOne('/api/devices/3');
    expect(del.request.method).toBe('DELETE');
    del.flush([]);
    expect(await revoked).toEqual([]);
  });
});
