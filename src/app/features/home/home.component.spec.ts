import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { CashService } from '../caisse/data/cash.service';
import { HomeComponent } from './home.component';

const user = (permissions: Permission[]): AuthUser => ({
  id: 3, name: 'Fatoumata Coulibaly', login: 'f.coulibaly', fonction: 'Caissière', service: 'Caisse', roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false,
});

async function render(permissions: Permission[], counts?: { cash?: { to_collect: number; unpaid: number } }) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions));
  await boot;
  if (counts?.cash) TestBed.inject(CashService).counts.set({ ...TestBed.inject(CashService).counts(), ...counts.cash });
  const fixture = TestBed.createComponent(HomeComponent);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement };
}

describe('HomeComponent (accueil par profil)', () => {
  beforeEach(() => localStorage.removeItem('medicure.nav.v1'));

  it('salue la personne, rappelle sa fonction et propose ses écrans du métier', async () => {
    const { el } = await render([Permission.CaisseVoir, Permission.CaisseCreer, Permission.CaisseModifier, Permission.CashCloseDay]);
    expect(el.querySelector('h1')?.textContent).toContain('Fatoumata Coulibaly');
    expect(el.textContent).toContain('Caissière · Caisse');
    const cards = Array.from(el.querySelectorAll('.home__card')).map((a) => a.textContent);
    expect(cards.join(' ')).toContain('À encaisser');
  });

  it('classe d’abord ce qui est rouge : impayés avant les factures à encaisser, avec le nombre lisible', async () => {
    const { el } = await render([Permission.CaisseVoir, Permission.CaisseCreer, Permission.CaisseModifier], { cash: { to_collect: 4, unpaid: 2 } });
    const rows = Array.from(el.querySelectorAll('.home__row')).map((a) => a.textContent?.replace(/\s+/g, ' ').trim());
    expect(rows[0]).toContain('Impayés');
    expect(rows[0]).toContain('2');
    expect(rows[1]).toContain('À encaisser');
  });

  it('sans rien en attente, le dit simplement', async () => {
    const { el } = await render([Permission.CaisseVoir, Permission.CaisseCreer, Permission.CaisseModifier]);
    expect(el.querySelector('.home__row')).toBeNull();
    expect(el.textContent).toContain('Rien d’urgent');
  });

  it('ne propose pas à une personne en lecture seule un écran où elle ne peut pas agir', async () => {
    const { el } = await render([Permission.DirectionVoir, Permission.CaisseVoir], { cash: { to_collect: 9, unpaid: 3 } });
    const text = el.textContent ?? '';
    expect(text).toContain('Direction générale');
    expect(text).not.toContain('Impayés');
  });
});
