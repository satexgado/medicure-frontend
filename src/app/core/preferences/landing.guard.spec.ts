import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { Permission } from '../models/auth/permission.enum';
import { AuthService, AuthUser } from '../services/auth.service';
import { landingGuard } from './landing.guard';
import { PreferencesService, UserPrefs } from './preferences.service';

const user = (permissions: Permission[], preferences: UserPrefs): AuthUser => ({
  id: 3, name: 'Fatoumata Coulibaly', login: 'f.coulibaly', fonction: null, service: null, roles: [], permissions, full_access: false, must_change_password: false, mfa_required: false, preferences,
});

async function run(permissions: Permission[], preferences: UserPrefs) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const boot = TestBed.inject(AuthService).bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions, preferences));
  await boot;
  const first = await TestBed.runInInjectionContext(() => landingGuard());
  const second = await TestBed.runInInjectionContext(() => landingGuard());
  return { first, second };
}

describe('landingGuard (« Ouvrir l’application sur… »)', () => {
  it('sans écran choisi, l’accueil s’ouvre', async () => {
    expect((await run([Permission.CaisseVoir], {})).first).toBe(true);
  });

  it('mène une seule fois à l’écran choisi : le lien « Accueil » du menu revient ensuite à l’accueil', async () => {
    const { first, second } = await run([Permission.CaisseVoir, Permission.CaisseCreer], { landing: '/caisse/jour' });
    expect(first instanceof UrlTree).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(first as UrlTree)).toBe('/caisse/jour');
    expect(second).toBe(true);
  });

  it('ignore un écran que la personne ne peut plus ouvrir (droit retiré depuis) ou qui n’existe pas', async () => {
    expect((await run([Permission.AgendaVoir], { landing: '/caisse/jour' })).first).toBe(true);
    TestBed.resetTestingModule();
    expect((await run([Permission.CaisseVoir], { landing: '/n-importe-quoi' })).first).toBe(true);
  });

  it('une nouvelle session de la même page repart de zéro (déconnexion puis reconnexion)', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: 'connexion', children: [] }]), provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const boot = auth.bootstrapSession();
    http.expectOne('/api/me').flush(user([Permission.CaisseVoir], { landing: '/caisse/jour' }));
    await boot;
    const prefs = TestBed.inject(PreferencesService);
    await TestBed.runInInjectionContext(() => landingGuard());
    expect(prefs.landingDone).toBe(true);
    const out = auth.logout();
    http.expectOne('/api/logout').flush(null);
    await out;
    TestBed.tick();
    expect(prefs.landingDone).toBe(false);
  });
});
