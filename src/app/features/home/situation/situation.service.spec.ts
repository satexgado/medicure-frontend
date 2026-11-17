import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../../core/services/auth.service';
import { SituationService } from './situation.service';

const user = (id: number, permissions: Permission[]): AuthUser => ({
  id, name: 'Test', login: 't', fonction: '', service: '', roles: ['Rôle libre'], permissions, full_access: false, must_change_password: false, mfa_required: false,
});

async function setup(permissions: Permission[]) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(3, permissions));
  await boot;
  const service = TestBed.inject(SituationService);
  TestBed.tick();
  return { auth, http, service };
}

const FIGURE = { key: 'revenue', label: 'Encaissé aujourd’hui', value: 10, unit: 'FCFA' as const, previous: 5, better: 'up' as const, compare: 'hier à la même heure', tone: null, hint: null, path: '/caisse/operations' };

describe('SituationService', () => {
  it('sans droit de lecture d’une unité : aucune requête, aucun bloc', async () => {
    const { http, service } = await setup([Permission.AdministrationVoir]);
    service.refresh();
    http.expectNone('/api/me/situation');
    expect(service.available()).toBe(false);
  });

  it('avec un droit de lecture : le bloc existe avant la réponse, garde les chiffres reçus, et disparaît si le serveur n’en a aucun', async () => {
    const { http, service } = await setup([Permission.CaisseVoir]);
    expect(service.available()).toBe(true);
    service.refresh();
    http.expectOne('/api/me/situation').flush({ figures: [FIGURE], generated_at: '2026-11-02T10:00:00+00:00' });
    expect(service.figures()).toHaveLength(1);
    expect(service.available()).toBe(true);

    service.refresh();
    http.expectOne('/api/me/situation').flush({ figures: [], generated_at: null });
    expect(service.available()).toBe(false);
  });

  it('une panne réseau garde les derniers chiffres connus et le dit', async () => {
    const { http, service } = await setup([Permission.CaisseVoir]);
    service.refresh();
    http.expectOne('/api/me/situation').flush({ figures: [FIGURE], generated_at: '2026-11-02T10:00:00+00:00' });
    service.refresh();
    http.expectOne('/api/me/situation').flush('boom', { status: 500, statusText: 'Server Error' });
    expect(service.failed()).toBe(true);
    expect(service.figures()).toHaveLength(1);
  });

  it('un autre compte ne voit jamais les chiffres du précédent', async () => {
    const { auth, http, service } = await setup([Permission.CaisseVoir]);
    service.refresh();
    http.expectOne('/api/me/situation').flush({ figures: [FIGURE], generated_at: '2026-11-02T10:00:00+00:00' });
    expect(service.figures()).toHaveLength(1);
    (auth as unknown as { _user: { set(u: AuthUser): void } })._user.set(user(4, [Permission.CaisseVoir]));
    TestBed.tick();
    expect(service.figures()).toEqual([]);
    expect(service.settled()).toBe(false);
  });
});
