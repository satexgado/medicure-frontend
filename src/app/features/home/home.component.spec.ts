import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { PreferencesService } from '../../core/preferences/preferences.service';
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

const NO_TASKS = { tasks: [], done: 0, total: 0 };

async function render(permissions: Permission[], counts?: { cash?: { to_collect: number; unpaid: number; first?: { to_collect: string | null; unpaid: string | null } } }, onboarding: object = NO_TASKS, situation: object = { figures: [], generated_at: null }) {
  TestBed.configureTestingModule({ imports: [HomeComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  await TestBed.compileComponents(); // l'accueil a un bloc @defer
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
  // La carte « Votre première journée » est un morceau paresseux : on attend son chargement puis la réponse du serveur.
  await fixture.whenStable();
  for (const req of http.match('/api/me/onboarding')) req.flush(onboarding);
  // « Ma situation » est aussi un morceau paresseux : sans chiffres du serveur, le bloc disparaît (les autres tests ne le voient pas).
  for (const req of http.match('/api/me/situation')) req.flush(situation);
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
    const card = el.querySelector('.fd');
    expect(card?.textContent).toContain('« À encaisser » liste les factures.');
    expect(card?.querySelectorAll('li')).toHaveLength(3);
    expect(card?.querySelector('a')?.getAttribute('href')).toBe('/aide/caisse');

    Array.from(card!.querySelectorAll('button')).find((b) => b.textContent?.includes('Masquer'))!.click();
    fixture.detectChanges();
    expect(el.querySelector('.fd')).toBeNull();
    expect(TestBed.inject(PreferencesService).prefs().guide).toBe(false);
    expect(el.textContent).toContain('Réafficher les premiers pas');
  });

  it('une personne qui a désactivé le mode découverte ne voit pas la carte', async () => {
    localStorage.setItem('medicure.guide.3', 'off');
    const { el } = await render(CAISSE);
    expect(el.querySelector('.fd')).toBeNull();
  });

  it('« Votre première journée » : les gestes du serveur, le premier non fait en avant, et la suite proposée quand rien n’est urgent', async () => {
    const tasks = [
      { key: 'cash_pay', title: 'Encaisser une facture', hint: 'Choisissez le mode de règlement.', path: '/caisse/jour', done: true, done_at: '2026-11-02T09:00:00+00:00' },
      { key: 'cash_close', title: 'Clôturer la journée', hint: 'Comptez les espèces.', path: '/caisse/cloture', done: false, done_at: null },
      { key: 'space', title: 'Régler votre espace', hint: 'Mode sombre, écrans épinglés.', path: '/compte', done: false, done_at: null },
    ];
    const { el } = await render([...CAISSE, Permission.CashCloseDay], undefined, { tasks, done: 1, total: 3 });

    expect(el.querySelector('.fd')?.textContent).toContain('Votre première journée');
    expect(el.querySelector('.fd__count')?.textContent).toContain('1 sur 3');
    const rows = Array.from(el.querySelectorAll('.fd__task'));
    expect(rows).toHaveLength(3);
    expect(rows[0].classList).toContain('fd__task--done');
    expect(rows[0].textContent).toContain('Fait le');
    expect(rows[1].classList).toContain('fd__task--next');
    expect(rows[1].querySelector('a.btn--primary')?.getAttribute('href')).toBe('/caisse/cloture');
    expect(rows[2].querySelector('a.btn--secondary')?.getAttribute('href')).toBe('/compte');
    expect(rows[0].querySelector('a')).toBeNull(); // un geste fait n'a plus de bouton
    expect(el.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')).toBe('1');
    // « À traiter maintenant » est vide : l'accueil propose la prochaine étape plutôt qu'un cul-de-sac.
    expect(el.textContent).toContain('Prochaine étape pour prendre vos marques');
    expect(Array.from(el.querySelectorAll('a')).some((a) => a.textContent?.trim() === 'Clôturer la journée')).toBe(true);
  });

  it('un geste dont l’écran n’est pas ouvrable par la personne reste un texte (jamais un lien mort)', async () => {
    const tasks = [{ key: 'adm_user', title: 'Créer un compte', hint: 'Mot de passe provisoire.', path: '/admin/utilisateurs', done: false, done_at: null }];
    const { el } = await render(CAISSE, undefined, { tasks, done: 0, total: 1 });
    const row = el.querySelector('.fd__task')!;
    expect(row.textContent).toContain('Créer un compte');
    expect(row.querySelector('a')).toBeNull();
  });

  it('quand tout est fait, la carte le dit et laisse la masquer', async () => {
    const tasks = [{ key: 'space', title: 'Régler votre espace', hint: '…', path: '/compte', done: true, done_at: null }];
    const { el } = await render(CAISSE, undefined, { tasks, done: 1, total: 1 });
    expect(el.querySelector('.fd .notice--success')?.textContent).toContain('fait le tour');
    expect(el.textContent).not.toContain('Prochaine étape pour prendre vos marques');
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

  describe('« Ma situation » : les chiffres de l’unité', () => {
    const FIGURES = {
      generated_at: '2026-11-02T10:00:00+00:00',
      figures: [
        { key: 'revenue', label: 'Encaissé aujourd’hui', value: 125000, unit: 'FCFA', previous: 100000, better: 'up', compare: 'hier à la même heure', tone: null, hint: null, path: '/caisse/operations' },
        { key: 'unpaid', label: 'Impayés', value: 4552078, unit: 'FCFA', previous: null, better: 'down', compare: null, tone: null, hint: '525 factures ouvertes', path: '/caisse/impayes' },
        { key: 'lab_critical', label: 'Résultats critiques à acquitter', value: 2, unit: null, previous: null, better: 'down', compare: null, tone: 'danger', hint: 'À acquitter sans attendre', path: '/laboratoire/suivi' },
      ],
    };

    it('montre les chiffres du serveur avec leur tendance et un lien vers l’écran où creuser', async () => {
      const { el } = await render(CAISSE, undefined, NO_TASKS, FIGURES);
      const section = el.querySelector('[aria-labelledby="home-situation"]')!;
      const cards = Array.from(section.querySelectorAll('.sit__card'));
      expect(cards).toHaveLength(3);
      expect(cards[0].textContent).toContain('Encaissé aujourd’hui');
      expect(cards[0].textContent?.replace(/\u00a0/g, ' ')).toContain('125 000');
      expect(cards[0].textContent).toContain('+25');
      expect(cards[0].textContent).toContain('hier à la même heure');
      expect(cards[0].classList).not.toContain('sit__card--danger');
      expect(cards[0].getAttribute('href')).toBe('/caisse/operations');
      expect(cards[1].textContent).not.toContain('hier'); // un état n’a pas de comparaison inventée
      // Écran que la personne ne peut pas ouvrir : le chiffre reste, sans lien mort.
      expect(cards[2].tagName).toBe('DIV');
      expect(cards[2].classList).toContain('sit__card--danger');
      expect(section.textContent).toContain('Comparaison avec la veille à la même heure');
    });

    it('prend sa place entre « À traiter maintenant » et « Vos écrans » ; masquable et déplaçable comme les autres blocs', async () => {
      const { el, fixture } = await render(CAISSE, undefined, NO_TASKS, FIGURES);
      const headings = () => Array.from(el.querySelectorAll('h2.home__h')).map((h) => h.textContent?.trim());
      expect(headings()).toEqual(['À traiter maintenant', 'Ma situation', 'Vos écrans']);
      TestBed.inject(PreferencesService).patch({ home: { order: ['situation', 'todo', 'post', 'screens'] } });
      fixture.detectChanges();
      expect(headings()[0]).toBe('Ma situation');
      TestBed.inject(PreferencesService).patch({ home: { hidden: ['situation'] } });
      fixture.detectChanges();
      expect(headings()).not.toContain('Ma situation');
    });

    it('un profil sans chiffre n’a pas le bloc (et ne voit pas d’en-tête vide)', async () => {
      const { el } = await render(CAISSE);
      expect(el.querySelector('[aria-labelledby="home-situation"]')).toBeNull();
    });

    it('sans aucun droit de lecture d’une unité, aucune requête', async () => {
      const { http } = await render([Permission.AdministrationVoir]);
      http.expectNone('/api/me/situation');
    });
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

describe('HomeComponent : personnaliser mon accueil (réglages du compte)', () => {
  beforeEach(() => {
    localStorage.removeItem('medicure.nav.v1');
    localStorage.removeItem('medicure.guide.3');
    localStorage.removeItem('medicure.nav.pins.3');
  });

  const headings = (el: HTMLElement) => Array.from(el.querySelectorAll('h2.home__h')).map((h) => h.textContent?.trim());
  const click = (el: HTMLElement, selector: string, text: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>(selector)).find((b) => b.textContent?.includes(text) || b.getAttribute('aria-label')?.includes(text))!.click();

  it('le bouton « Personnaliser » ouvre la barre de réglage : écran de démarrage, rétablir, blocs réordonnables', async () => {
    const { el, fixture } = await render(CAISSE);
    expect(el.querySelector('.home__edit')).toBeNull();
    (el.querySelector('.home__perso') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.home__edit')?.textContent).toContain('suivent votre compte');
    expect(el.querySelectorAll('.home__tools').length).toBeGreaterThanOrEqual(2);
    const options = Array.from(el.querySelectorAll('.home__start option')).map((o) => o.textContent?.trim());
    expect(options.some((t) => t?.includes('Caisse · À encaisser'))).toBe(true);
    expect(options.join(' ')).not.toContain('Accueil ·'); // l'accueil est le choix par défaut, pas un écran de la liste
  });

  it('descendre « À traiter maintenant » le place sous « Vos écrans », et le réglage part sur le compte', async () => {
    const { el, fixture, http } = await render(CAISSE);
    expect(headings(el)).toEqual(['À traiter maintenant', 'Vos écrans']);
    (el.querySelector('.home__perso') as HTMLButtonElement).click();
    fixture.detectChanges();
    click(el, '.home__tools button', 'Descendre le bloc À traiter maintenant');
    fixture.detectChanges();
    expect(headings(el)).toEqual(['Vos écrans', 'À traiter maintenant']);
    expect(TestBed.inject(PreferencesService).prefs().home?.order).toEqual(['screens', 'todo']);

    const sent = TestBed.inject(PreferencesService).flush();
    const put = http.expectOne('/api/me/preferences');
    expect(put.request.body).toEqual({ home: { order: ['screens', 'todo'], hidden: [] } });
    put.flush({ preferences: {} });
    await sent;
  });

  it('masquer un bloc le retire ; mais une pastille rouge reste rappelée (personnaliser n’efface jamais l’urgence)', async () => {
    const { el, fixture } = await render(CAISSE, { cash: { to_collect: 0, unpaid: 2 } });
    (el.querySelector('.home__perso') as HTMLButtonElement).click();
    fixture.detectChanges();
    click(el, '.home__tools button', 'Masquer');
    fixture.detectChanges();
    expect(headings(el)).toEqual(['Vos écrans']);
    expect(el.textContent).toContain('Masqué');

    (el.querySelector('.home__perso') as HTMLButtonElement).click(); // « Terminé »
    fixture.detectChanges();
    expect(headings(el)).toEqual(['Vos écrans']);
    expect(el.querySelector('.notice--danger')?.textContent).toContain('Du travail urgent');
    click(el, '.notice--danger button', 'réafficher');
    fixture.detectChanges();
    expect(headings(el)).toContain('À traiter maintenant');
  });

  it('sans pastille rouge, un bloc masqué ne laisse aucune trace hors du mode « Personnaliser »', async () => {
    const { el, fixture } = await render(CAISSE);
    TestBed.inject(PreferencesService).patch({ home: { hidden: ['todo'] } });
    fixture.detectChanges();
    expect(headings(el)).toEqual(['Vos écrans']);
    expect(el.querySelector('.notice--danger')).toBeNull();
  });

  it('épingler depuis l’accueil (au lieu du seul saut rapide) et choisir l’écran de démarrage', async () => {
    const { el, fixture } = await render(CAISSE);
    (el.querySelector('.home__perso') as HTMLButtonElement).click();
    fixture.detectChanges();
    const first = el.querySelector('.home__card--edit')!;
    expect(first.textContent).toContain('choisi pour votre métier');
    click(el, '.home__card--edit button', 'Épingler');
    fixture.detectChanges();
    const pins = TestBed.inject(PreferencesService).prefs().pins ?? [];
    expect(pins).toHaveLength(1);
    expect(el.querySelector('.home__card--edit')?.textContent).toContain('Épinglé');

    const select = el.querySelector<HTMLSelectElement>('.home__start select')!;
    select.value = '/caisse/jour';
    select.dispatchEvent(new Event('change'));
    expect(TestBed.inject(PreferencesService).prefs().landing).toBe('/caisse/jour');
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(TestBed.inject(PreferencesService).prefs().landing).toBeUndefined();
  });

  it('« Rétablir la disposition » revient à l’ordre et aux blocs du profil', async () => {
    const { el, fixture } = await render(CAISSE);
    TestBed.inject(PreferencesService).patch({ home: { order: ['screens', 'todo'], hidden: ['todo'] } });
    (el.querySelector('.home__perso') as HTMLButtonElement).click();
    fixture.detectChanges();
    click(el, '.home__edit-end button', 'Rétablir la disposition');
    fixture.detectChanges();
    expect(TestBed.inject(PreferencesService).prefs().home).toBeUndefined();
    expect(headings(el)).toEqual(['À traiter maintenant', 'Vos écrans']);
  });
});

