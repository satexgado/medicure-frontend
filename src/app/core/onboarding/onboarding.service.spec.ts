import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, AuthUser } from '../services/auth.service';
import { OnboardingService } from './onboarding.service';

const USER: AuthUser = {
  id: 7, name: 'Awa Koné', login: 'a.kone', fonction: 'Infirmière', service: 'Soins', roles: ['Rôle libre'],
  permissions: [], full_access: false, must_change_password: false, mfa_required: false,
};

const STATE = {
  tasks: [
    { key: 'care_done', title: 'Faire un premier soin', hint: 'Touchez « Fait ».', path: '/infirmier/soins', done: true, done_at: '2026-11-02T08:00:00+00:00' },
    { key: 'vitals', title: 'Enregistrer des constantes', hint: 'Onglet Constantes.', path: '/infirmier/soins', done: false, done_at: null },
    { key: 'space', title: 'Régler votre espace', hint: 'Mode sombre.', path: '/compte', done: false, done_at: null },
  ],
  done: 1,
  total: 3,
};

describe('OnboardingService', () => {
  async function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const boot = auth.bootstrapSession();
    http.expectOne('/api/me').flush(USER);
    await boot;
    return { service: TestBed.inject(OnboardingService), http, auth };
  }

  it('lit les gestes du serveur : progression et prochaine étape (le premier geste non fait)', async () => {
    const { service, http } = await setup();
    expect(service.tasks()).toEqual([]);
    expect(service.next()).toBeNull();

    service.load();
    http.expectOne('/api/me/onboarding').flush(STATE);

    expect(service.total()).toBe(3);
    expect(service.done()).toBe(1);
    expect(service.complete()).toBe(false);
    expect(service.next()?.key).toBe('vitals');
  });

  it('est terminé quand chaque geste est fait, et n’a alors plus de prochaine étape', async () => {
    const { service, http } = await setup();
    service.load();
    http.expectOne('/api/me/onboarding').flush({ ...STATE, tasks: STATE.tasks.map((t) => ({ ...t, done: true })), done: 3 });
    expect(service.complete()).toBe(true);
    expect(service.next()).toBeNull();
  });

  it('une panne réseau garde la dernière liste connue (jamais une fausse liste vide)', async () => {
    const { service, http } = await setup();
    service.load();
    http.expectOne('/api/me/onboarding').flush(STATE);
    service.load();
    http.expectOne('/api/me/onboarding').flush('x', { status: 500, statusText: 'Erreur' });
    expect(service.total()).toBe(3);
  });

  it('se vide au verrouillage : la personne suivante ne voit pas la liste de la précédente', async () => {
    const { service, http, auth } = await setup();
    service.load();
    http.expectOne('/api/me/onboarding').flush(STATE);
    expect(service.total()).toBe(3);

    auth.markLocked();
    TestBed.tick();

    expect(service.state()).toBeNull();
    expect(service.next()).toBeNull();
  });
});
