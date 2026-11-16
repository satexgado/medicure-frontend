import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { RoleSignalsService } from '../../core/signals/role-signals.service';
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

  it('« À votre poste » : la file de « Suivant » (ordre du serveur) ; le premier de la liste est « Commencer par … »', async () => {
    const { el, fixture, http } = await render(CAISSE);
    const chip = (code: string, name: string, minutes: number, late: boolean) => ({ station: 'caisse', station_label: 'Caisse', patient_code: code, name, sex: 'F', age: 34, since: '09:32', minutes, late, hint: 'règlement', kind: 'invoice', ref: 'FAC-1', state: null, ticket: null, called_at: null });
    http.expectOne('/api/flow').flush({
      generated_at: '10:00', bottleneck: null, next_on: true, next_total: 3,
      // Ordre du serveur : le patient en retard d'abord (même s'il attend moins que le suivant).
      next: [chip('MED-003187', 'SANGARÉ K.', 28, true), chip('MED-001042', 'DIALLO B.', 40, false)],
      lanes: [
        { key: 'attente', label: 'Attente médecin', delay: 30, mine: false, callable: false, stale: 0, count: 1, oldest: 50, late: 1, chips: [{ patient_code: 'MED-000009', name: 'AUTRE P.', sex: 'M', age: 40, since: '09:10', minutes: 50, late: true, hint: null }] },
        { key: 'caisse', label: 'Caisse', delay: 15, mine: true, callable: true, stale: 0, count: 2, oldest: 40, late: 1, chips: [] },
      ],
    });
    fixture.detectChanges();
    const post = el.querySelector('[aria-labelledby="home-post"]')!;
    expect(post.textContent).toContain('3 patients à votre poste');   // le total du serveur, pas le nombre de pastilles
    expect(post.textContent).toContain('le plus ancien : 40 min');
    expect(post.textContent).not.toContain('AUTRE P.'); // une voie qui n’est pas la sienne n’y figure pas
    const names = Array.from(post.querySelectorAll('.home__chip strong')).map((n) => n.textContent);
    expect(names).toEqual(['SANGARÉ K.', 'DIALLO B.']);
    // « Commencer par » désigne le premier de la liste, jamais un autre patient.
    expect(post.querySelector('.btn--primary')?.textContent).toContain('SANGARÉ K.');
    expect(post.querySelector('.home__chip--late')?.textContent).toContain('Caisse · règlement');
  });

  it('« À votre poste » dit que personne n’attend quand les voies de la personne sont vides', async () => {
    const { el, fixture, http } = await render(CAISSE);
    http.expectOne('/api/flow').flush({ generated_at: '10:00', bottleneck: null, next_on: true, next: [], lanes: [{ key: 'caisse', label: 'Caisse', delay: 15, mine: true, callable: true, stale: 0, count: 0, oldest: 0, late: 0, chips: [] }] });
    fixture.detectChanges();
    expect(el.querySelector('[aria-labelledby="home-post"]')?.textContent).toContain('Personne n’attend à votre poste');
  });

  describe('« Ce qui m’attend » des métiers sans file (signaux du serveur)', () => {
    const DIRECTION = [Permission.DirectionVoir];

    it('la Direction voit ses alertes à décider au lieu d’un « rien d’urgent » trompeur', async () => {
      const { el, fixture, http } = await render(DIRECTION);
      http.expectOne('/api/me/signals').flush({ signals: { directionAlerts: { count: 3, first: 'Stocks critiques' } } });
      fixture.detectChanges();
      const row = el.querySelector('.home__row')?.textContent?.replace(/\s+/g, ' ') ?? '';
      expect(row).toContain('Direction générale');
      expect(row).toContain('Stocks critiques');
      expect(el.querySelector('.home__row a.btn')?.getAttribute('href')).toBe('/direction/generale');
      expect(el.textContent).not.toContain('Rien d’urgent');
    });

    it('le comptable, la RH et la qualité ont chacun leur ligne et leur verbe', async () => {
      const { el, fixture, http } = await render([Permission.ComptabiliteVoir, Permission.ComptabiliteCreer, Permission.RhVoir, Permission.RhValider, Permission.QualiteVoir, Permission.QualiteModifier]);
      http.expectOne('/api/me/signals').flush({ signals: {
        expensesDue: { count: 2, first: 'PPM · en retard de 9 j' },
        absencesPending: { count: 1, first: 'Dr Keïta · Congé annuel' },
        incidentsLate: { count: 1, first: 'INC-0042 · Chute au couloir' },
      } });
      fixture.detectChanges();
      const rows = Array.from(el.querySelectorAll('.home__row')).map((r) => r.textContent?.replace(/\s+/g, ' ').trim() ?? '');
      // Rouge d'abord (retard d'analyse), puis les « à traiter ».
      expect(rows[0]).toContain('Suivi des incidents');
      expect(rows.join(' ')).toContain('en retard de 9 j');
      expect(Array.from(el.querySelectorAll('.home__row a.btn')).map((a) => a.textContent?.trim()).sort()).toEqual(['Analyser', 'Décider', 'Payer']);
    });

    it('ne demande les signaux qu’à une personne qui peut en traiter un', async () => {
      const { http } = await render(CAISSE);
      http.expectNone('/api/me/signals');
    });

    it('un signal pour un écran où la personne ne peut qu’observer n’apparaît jamais (le droit d’agir décide)', async () => {
      // Imagerie en « voir » seulement pour quelqu'un qui agit ailleurs (caisse) : même si une réponse trop généreuse arrivait, la ligne reste masquée.
      const { el, fixture } = await render([Permission.ImagerieVoir, Permission.CaisseVoir, Permission.CaisseCreer]);
      TestBed.inject(RoleSignalsService).signals.set({ imagingWork: { count: 12, first: 'DEMBÉLÉ H. · Échographie' } });
      fixture.detectChanges();
      expect(el.querySelector('.home__row')).toBeNull();
    });
  });
});
