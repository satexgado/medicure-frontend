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

const CHAPTERS = [
  { slug: 'demarrer', title: 'Se connecter', permissions: [], first_steps: ['Le menu.', 'La fiche rapide.', 'Ctrl K.'] },
  { slug: 'caisse', title: 'Caisse', permissions: ['caisse.voir'], first_steps: ['« À encaisser » liste les factures.', 'Choisissez le mode.', 'Clôturez le soir.'] },
];

const CAISSE = [Permission.CaisseVoir, Permission.CaisseCreer, Permission.CaisseModifier];

async function render(permissions: Permission[], counts?: { cash?: { to_collect: number; unpaid: number; first?: { to_collect: string | null; unpaid: string | null } } }) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions));
  await boot;
  if (counts?.cash) TestBed.inject(CashService).counts.set(counts.cash);
  const fixture = TestBed.createComponent(HomeComponent);
  fixture.detectChanges();
  http.expectOne('/help/chapters.json').flush(CHAPTERS);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture, http };
}

describe('HomeComponent (accueil par profil)', () => {
  beforeEach(() => {
    localStorage.removeItem('medicure.nav.v1');
    localStorage.removeItem('medicure.guide.3');
  });

  it('salue la personne, rappelle sa fonction et propose ses écrans du métier', async () => {
    const { el } = await render([...CAISSE, Permission.CashCloseDay]);
    expect(el.querySelector('h1')?.textContent).toContain('Fatoumata Coulibaly');
    expect(el.textContent).toContain('Caissière · Caisse');
    expect(Array.from(el.querySelectorAll('.home__card')).map((a) => a.textContent).join(' ')).toContain('À encaisser');
  });

  it('classe d’abord ce qui est rouge, montre le premier élément et un bouton d’action', async () => {
    const { el } = await render(CAISSE, { cash: { to_collect: 4, unpaid: 2, first: { to_collect: 'KONÉ Awa · 6 600 FCFA', unpaid: 'Plus ancien : KANTÉ Moussa · 30 jours' } } });
    const rows = Array.from(el.querySelectorAll('.home__row')).map((a) => a.textContent?.replace(/\s+/g, ' ').trim() ?? '');
    expect(rows[0]).toContain('Impayés');
    expect(rows[0]).toContain('Plus ancien : KANTÉ Moussa · 30 jours');
    expect(rows[1]).toContain('KONÉ Awa · 6 600 FCFA');
    expect(Array.from(el.querySelectorAll('.home__row a.btn')).map((a) => a.textContent?.trim())).toEqual(['Voir', 'Encaisser']);
    expect(el.querySelector('.home__row a.btn')?.getAttribute('href')).toBe('/caisse/impayes');
  });

  it('sans rien en attente, le dit simplement', async () => {
    const { el } = await render(CAISSE);
    expect(el.querySelector('.home__row')).toBeNull();
    expect(el.textContent).toContain('Rien d’urgent');
  });

  it('en mode découverte, la carte « Premiers pas » reprend les 3 gestes du chapitre du métier et peut se masquer durablement', async () => {
    const { el, fixture } = await render(CAISSE);
    const card = el.querySelector('.home__first');
    expect(card?.textContent).toContain('« À encaisser » liste les factures.');
    expect(card?.querySelectorAll('li')).toHaveLength(3);
    expect(card?.querySelector('a')?.getAttribute('href')).toBe('/aide/caisse');

    Array.from(card!.querySelectorAll('button')).find((b) => b.textContent?.includes('Masquer'))!.click();
    fixture.detectChanges();
    expect(el.querySelector('.home__first')).toBeNull();
    expect(localStorage.getItem('medicure.guide.3')).toBe('off');
    expect(el.textContent).toContain('Réafficher les premiers pas');
  });

  it('une personne qui a désactivé le mode découverte ne voit pas la carte', async () => {
    localStorage.setItem('medicure.guide.3', 'off');
    const { el } = await render(CAISSE);
    expect(el.querySelector('.home__first')).toBeNull();
  });

  it('ne propose pas à une personne en lecture seule un écran où elle ne peut pas agir, et le lui explique', async () => {
    const { el } = await render([Permission.DirectionVoir, Permission.CaisseVoir], { cash: { to_collect: 9, unpaid: 3 } });
    const text = el.textContent ?? '';
    expect(text).toContain('Direction générale');
    expect(el.querySelector('.home__row')).toBeNull();
    expect(text).toContain('Votre profil consulte, il n’agit pas, sur ces écrans');
    expect(text).toContain('Caisse');
  });

  it('« À votre poste » : les patients qui attendent là où la personne agit, le plus ancien d’abord, avec l’attente', async () => {
    const { el, fixture, http } = await render(CAISSE);
    http.expectOne('/api/flow').flush({
      generated_at: '10:00', bottleneck: null,
      lanes: [
        { key: 'attente', label: 'Attente médecin', delay: 30, mine: false, count: 1, oldest: 50, late: 1, chips: [{ patient_code: 'MED-000009', name: 'AUTRE P.', sex: 'M', age: 40, since: '09:10', minutes: 50, late: true, hint: null }] },
        { key: 'caisse', label: 'Caisse', delay: 15, mine: true, count: 2, oldest: 28, late: 1, chips: [
          { patient_code: 'MED-003187', name: 'SANGARÉ K.', sex: 'F', age: 34, since: '09:32', minutes: 28, late: true, hint: 'règlement' },
          { patient_code: 'MED-001042', name: 'DIALLO B.', sex: 'M', age: 50, since: '09:55', minutes: 5, late: false, hint: 'règlement' },
        ] },
      ],
    });
    fixture.detectChanges();
    const post = el.querySelector('[aria-labelledby="home-post"]')!;
    expect(post.textContent).toContain('2 patients à votre poste');
    expect(post.textContent).toContain('le plus ancien : 28 min');
    expect(post.textContent).not.toContain('AUTRE P.'); // une voie qui n’est pas la sienne n’y figure pas
    const names = Array.from(post.querySelectorAll('.home__chip strong')).map((n) => n.textContent);
    expect(names).toEqual(['SANGARÉ K.', 'DIALLO B.']);
    expect(post.querySelector('.home__chip--late')?.textContent).toContain('Caisse · règlement');
  });

  it('« À votre poste » dit que personne n’attend quand les voies de la personne sont vides', async () => {
    const { el, fixture, http } = await render(CAISSE);
    http.expectOne('/api/flow').flush({ generated_at: '10:00', bottleneck: null, lanes: [{ key: 'caisse', label: 'Caisse', delay: 15, mine: true, count: 0, oldest: 0, late: 0, chips: [] }] });
    fixture.detectChanges();
    expect(el.querySelector('[aria-labelledby="home-post"]')?.textContent).toContain('Personne n’attend à votre poste');
  });
});
