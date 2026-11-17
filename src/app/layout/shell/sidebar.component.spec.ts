import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { NavModel } from './nav-model.service';
import { QuickJumpComponent } from './quick-jump.component';
import { SidebarComponent } from './sidebar.component';
import { SidebarState } from './sidebar-state.service';

/** Données du compte propres au test (fiche du personnel, soignant à domicile) ; remises à zéro avant chaque test. */
let account: Partial<AuthUser> = {};
beforeEach(() => { account = {}; });

const user = (permissions: Permission[], practitioner = false): AuthUser => ({
  id: 7, name: 'Awa Traoré', login: 'a.traore', fonction: null, service: null, roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false, is_practitioner: practitioner, ...account,
});

function setup(permissions: Permission[], practitioner = false) {
  localStorage.removeItem('medicure.nav.v1');
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', children: [] }]),
      provideHttpClient(),
      provideHttpClientTesting(),
    ],
  });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions, practitioner));
  return { auth, http, boot };
}

async function render(permissions: Permission[], url = '/', practitioner = false) {
  const { boot } = setup(permissions, practitioner);
  await boot;
  await TestBed.inject(Router).navigateByUrl(url);
  const fixture = TestBed.createComponent(SidebarComponent);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, state: TestBed.inject(SidebarState) };
}

const links = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLAnchorElement>('nav a.sb__link')).map((a) => a.getAttribute('href'));

describe('SidebarComponent', () => {
  afterEach(() => localStorage.removeItem('medicure.nav.v1'));

  it("n'affiche que les écrans permis : le droit « caisse » ouvre la caisse et rien d'autre", async () => {
    const { el } = await render([Permission.CaisseVoir]);
    const hrefs = links(el);
    expect(hrefs).toContain('/caisse/jour');
    expect(hrefs.some((h) => h?.startsWith('/admin') || h?.startsWith('/laboratoire') || h?.startsWith('/pharmacie'))).toBe(false);
  });

  it('place les écrans du métier dans « Principal » et les range une seule fois', async () => {
    const { el } = await render([Permission.CaisseVoir, Permission.CaisseCreer, Permission.CaisseModifier, Permission.CashCloseDay, Permission.DossierAdminVoir, Permission.DossierAdminCreer], '/caisse/impayes');
    expect(el.querySelector('#sb-principal')?.textContent).toContain('Principal');
    const hrefs = links(el);
    // Les 4 écrans de la caisse (où la personne agit) occupent « Principal » et ne se répètent pas dans leur section, qui disparaît.
    expect(hrefs.filter((h) => h === '/caisse/jour')).toHaveLength(1);
    expect(hrefs.filter((h) => h === '/caisse/operations')).toHaveLength(1);
    // Impayés et Clôture sont des onglets de leurs pages, pas des entrées du menu ; l'onglet allume l'entrée qui le porte.
    expect(hrefs).not.toContain('/caisse/impayes');
    expect(hrefs).not.toContain('/caisse/cloture');
    expect(el.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe('/caisse/jour');
    expect(Array.from(el.querySelectorAll<HTMLButtonElement>('button.sb__group')).find((b) => b.textContent?.includes('Caisse'))).toBeUndefined();
    // « Rechercher » et « Nouveau dossier » complètent « Principal » (4 entrées) : leur section « Patients » disparaît.
    expect(hrefs).toEqual(expect.arrayContaining(['/patients', '/patients/nouveau']));
    expect(Array.from(el.querySelectorAll<HTMLButtonElement>('button.sb__group')).find((b) => b.textContent?.includes('Patients'))).toBeUndefined();
  });

  it("surligne l'entrée parente d'une page de détail et la marque aria-current", async () => {
    const { el } = await render([Permission.DossierAdminVoir, Permission.DossierAdminCreer], '/patients/MED-000001');
    const current = el.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0].getAttribute('href')).toBe('/patients');
  });

  it('une section repliée se rouvre au clic et le choix est mémorisé', async () => {
    const { fixture, el, state } = await render([Permission.ComptabiliteVoir, Permission.ComptabiliteCreer, Permission.ComptabiliteModifier, Permission.ComptabiliteExporter], '/');
    const compta = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button.sb__group')).find((b) => b.textContent?.includes('Comptabilité'))!;
    expect(compta().getAttribute('aria-expanded')).toBe('false');
    // Lecture seule partout : « Principal » prend les écrans par rang (caisse, puis comptabilité) ; le reste de la comptabilité reste replié.
    expect(links(el)).toContain('/comptabilite/synthese');
    expect(links(el)).not.toContain('/comptabilite/plan-comptes');

    compta().click();
    fixture.detectChanges();
    expect(compta().getAttribute('aria-expanded')).toBe('true');
    expect(links(el)).toContain('/comptabilite/plan-comptes');
    expect(links(el)).toContain('/comptabilite/synthese');
    expect(state.groups()['compta']).toBe(true);
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem('medicure.nav.v1') ?? '{}').groups.compta).toBe(true);
  });

  it('replié, la barre garde un nom accessible et une infobulle pour chaque entrée, avec la section en repère', async () => {
    const { fixture, el, state } = await render([Permission.PharmacieVoir]);
    state.collapsedPref.set(true);
    fixture.detectChanges();
    const first = el.querySelector<HTMLAnchorElement>('nav a[href="/pharmacie/dispensation"]')!;
    expect(first.getAttribute('title')).toBe('Pharmacie · Dispensation');
    expect(first.querySelector('.sb__label')?.classList.contains('sr-only')).toBe(true);
    expect(first.textContent).toContain('Dispensation');
  });

  it("n'affiche aucune pastille quand rien n'est en attente", async () => {
    const { el } = await render([Permission.AgendaVoir]);
    expect(el.querySelector('nav .sb__badge')).toBeNull();
  });

  it('Ma tournée est signalée comme une autre application', async () => {
    account = { home_care: true };
    const { el } = await render([Permission.VisitesDomicileVoir], '/soignant/tournee');
    const tournee = el.querySelector('nav a[href="/soignant/tournee"]');
    expect(tournee?.textContent).toContain('application mobile');
  });

  it('Ma tournée n’est proposée qu’aux soignants à domicile, même avec le droit de voir les visites', async () => {
    const { el } = await render([Permission.VisitesDomicileVoir], '/');
    expect(links(el)).not.toContain('/soignant/tournee');
  });

  it('Mes absences n’est proposée qu’aux comptes liés à une fiche du personnel', async () => {
    // « Mon espace » est replié : on lit le modèle du menu (ce que la personne peut ouvrir), pas le DOM.
    await render([Permission.AgendaVoir], '/');
    expect(TestBed.inject(NavModel).visible().map((i) => i.path)).not.toContain('/rh/mes-absences');
    TestBed.resetTestingModule();

    account = { has_staff_record: true };
    await render([Permission.AgendaVoir], '/');
    expect(TestBed.inject(NavModel).visible().map((i) => i.path)).toContain('/rh/mes-absences');
  });

  it('pharmacie : une seule entrée de menu (la dispensation) ; les autres écrans sont des onglets, mais restent trouvables', async () => {
    const { el } = await render([Permission.PharmacieVoir, Permission.PharmacieCreer, Permission.PharmacieModifier], '/');
    expect(links(el).filter((h) => h?.startsWith('/pharmacie'))).toEqual(['/pharmacie/dispensation']);
  });
});

describe('SidebarComponent : quotidien et « Autres écrans »', () => {
  afterEach(() => localStorage.removeItem('medicure.nav.v1'));
  const others = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('button.sb__group')).find((b) => b.textContent?.includes('Autres écrans'));

  it('la caisse en lecture seule va dans « Autres écrans », repliée, pendant que la direction occupe « Principal »', async () => {
    const { el } = await render([Permission.DirectionVoir, Permission.CaisseVoir]);
    expect(links(el)).toEqual(expect.arrayContaining(['/direction/generale', '/direction/medicale']));
    expect(links(el)).not.toContain('/caisse/jour');
    expect(others(el)?.getAttribute('aria-expanded')).toBe('false');
  });

  it('« Autres écrans » se rouvre au clic et rappelle le domaine de chaque écran', async () => {
    const { fixture, el } = await render([Permission.DirectionVoir, Permission.CaisseVoir]);
    others(el)!.click();
    fixture.detectChanges();
    expect(links(el)).toContain('/caisse/jour');
    expect(el.querySelector('nav a[href="/caisse/jour"] .sb__domain')?.textContent).toContain('Caisse');
  });

  it('la page courante rangée dans « Autres écrans » ouvre cette section et reste surlignée', async () => {
    const { el } = await render([Permission.DirectionVoir, Permission.CaisseVoir], '/caisse/impayes');
    expect(others(el)?.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('[aria-current="page"]')?.getAttribute('href')).toBe('/caisse/jour');
  });

  it('« Mes patients » n’apparaît que pour un compte ayant une fiche praticien', async () => {
    const without = await render([Permission.DossierMedicalVoir, Permission.DossierMedicalModifier]);
    expect(links(without.el)).not.toContain('/medecin/journee');
    TestBed.resetTestingModule();
    const withFile = await render([Permission.DossierMedicalVoir, Permission.DossierMedicalModifier], '/', true);
    expect(links(withFile.el)).toContain('/medecin/journee');
  });

  it('un profil purement consultatif garde son menu : rien n’est replié dans « Autres écrans »', async () => {
    const { el } = await render([Permission.CaisseVoir, Permission.LaboratoireVoir]);
    expect(others(el)).toBeUndefined();
    expect(links(el)).toContain('/caisse/jour');
  });
});

describe('SidebarState et tiroir', () => {
  it('ouvre et ferme le tiroir, redonne le focus au bouton qui l’a ouvert et se referme à la navigation', async () => {
    const { boot } = setup([]);
    await boot;
    const state = TestBed.inject(SidebarState);
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    // Simule une fenêtre étroite : la barre devient un tiroir.
    (state as unknown as { small: { set(v: boolean): void } }).small.set(true);
    expect(state.mode()).toBe('drawer');
    state.openDrawer();
    expect(state.overlay()).toBe(true);
    await TestBed.inject(Router).navigateByUrl('/aide');
    expect(state.drawerOpen()).toBe(false);
    await Promise.resolve();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('en mode icônes (tablette), « déplier » ouvre le tiroir au lieu de changer la préférence', async () => {
    const { boot } = setup([]);
    await boot;
    const state = TestBed.inject(SidebarState);
    (state as unknown as { medium: { set(v: boolean): void } }).medium.set(true);
    expect(state.mode()).toBe('rail');
    expect(state.compact()).toBe(true);
    state.toggleCollapse();
    expect(state.drawerOpen()).toBe(true);
    expect(state.compact()).toBe(false);
    expect(state.collapsedPref()).toBe(false);
  });
});

describe('Écrans épinglés', () => {
  it("Ctrl + Entrée dans le saut rapide épingle l'écran choisi : il passe en tête de « Principal » et reste mémorisé pour ce compte", async () => {
    const { boot, http } = setup([Permission.CaisseVoir]);
    await boot;
    const state = TestBed.inject(SidebarState);
    const fixture = TestBed.createComponent(QuickJumpComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input')!;
    input.value = 'journee';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    fixture.detectChanges();
    expect(state.pins()).toEqual(['/caisse/operations']);
    expect(el.querySelector('.qj__notice')?.textContent).toContain('épinglé');
    // Les épinglés sont un réglage du COMPTE : ils partent au serveur (et suivent la personne sur ses autres appareils).
    const sent = TestBed.inject(PreferencesService).flush();
    const put = http.expectOne('/api/me/preferences');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ pins: ['/caisse/operations'] });
    put.flush({ preferences: { pins: ['/caisse/operations'] } });
    await sent;

    // Rendu de la barre : l'écran épinglé est le premier de « Principal », affiché une seule fois.
    const sidebar = TestBed.createComponent(SidebarComponent);
    sidebar.detectChanges();
    const principal = Array.from((sidebar.nativeElement as HTMLElement).querySelectorAll('#sb-principal + ul a')).map((a) => a.getAttribute('href'));
    expect(principal[0]).toBe('/caisse/operations');
    expect(principal.filter((h) => h === '/caisse/operations')).toHaveLength(1);

    // Même raccourci : on le retire.
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true }));
    expect(state.pins()).toEqual([]);
  });

  it('refuse un neuvième écran, ne propose pas Accueil/Aide/Compte et ignore un stockage abîmé', async () => {
    localStorage.setItem('medicure.nav.pins.7', '{pas du json');
    const { boot } = setup([Permission.CaisseVoir]);
    await boot;
    const state = TestBed.inject(SidebarState);
    TestBed.tick();
    expect(state.pins()).toEqual([]);
    for (let n = 0; n < 8; n++) expect(state.togglePin(`/x/${n}`)).toBe(true);
    expect(state.togglePin('/x/8')).toBe(false);
    expect(state.pins()).toHaveLength(8);
    localStorage.removeItem('medicure.nav.pins.7');

    const fixture = TestBed.createComponent(QuickJumpComponent);
    fixture.detectChanges();
    const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('[role="option"]'));
    const home = rows.find((r) => r.querySelector('.qj__label')?.textContent?.trim() === 'Accueil');
    expect(home?.querySelector('.qj__pin')).toBeNull();
  });
});

describe('QuickJumpComponent', () => {
  it('filtre sans accents, parmi les écrans permis seulement, et ouvre le choix à Entrée', async () => {
    const { boot } = setup([Permission.LaboratoireVoir]);
    await boot;
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(QuickJumpComponent);
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;

    const input = el.querySelector<HTMLInputElement>('input')!;
    input.value = 'suivi des dem';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const labels = Array.from(el.querySelectorAll('[role="option"] .qj__label')).map((n) => n.textContent);
    expect(labels).toEqual(['Suivi des demandes']);

    input.value = 'utilisateurs';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelector('.qj__empty')).not.toBeNull(); // pas le droit : l'écran n'est pas proposé

    input.value = 'suivi des dem';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(navigate).toHaveBeenCalledWith('/laboratoire/suivi');
    expect(closed).toHaveBeenCalled();
  });
});
