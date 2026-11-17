import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, AuthUser } from '../services/auth.service';
import { applyPatch, combinePatch, PreferencesService, UserPrefs } from './preferences.service';
import { HomeBlock, homeLayout, moveBlock } from './home-layout';

const user = (preferences?: UserPrefs, id = 7): AuthUser => ({
  id, name: 'Awa Traoré', login: 'a.traore', fonction: null, service: null, roles: [], permissions: [], full_access: false, must_change_password: false, mfa_required: false, preferences,
});

async function setup(preferences?: UserPrefs, id = 7) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const boot = TestBed.inject(AuthService).bootstrapSession();
  http.expectOne('/api/me').flush(user(preferences, id));
  await boot;
  const prefs = TestBed.inject(PreferencesService);
  return { http, prefs };
}

describe('applyPatch / combinePatch (même fusion que le serveur)', () => {
  it('remplace une clé, retire sur null et fusionne les vues entrée par entrée', () => {
    const base: UserPrefs = { theme: 'dark', pins: ['/a'], views: { 'labo:file': 'entry', 'parcours:scope': 'all' } };
    const out = applyPatch(base, { theme: null, pins: [], views: { 'labo:file': null, 'x:y': 'z' } });
    expect(out).toEqual({ pins: [], views: { 'parcours:scope': 'all', 'x:y': 'z' } });
    expect(applyPatch({ views: { a: '1' } }, { views: { a: null } })).toEqual({});
  });

  it('cumule deux changements en attente en gardant les null (ils doivent encore partir)', () => {
    expect(combinePatch({ theme: 'dark', views: { a: '1' } }, { theme: null, views: { b: null } })).toEqual({ theme: null, views: { a: '1', b: null } });
  });
});

describe('PreferencesService', () => {
  beforeEach(() => {
    localStorage.removeItem('medicure.nav.pins.7');
    localStorage.removeItem('medicure.guide.7');
    localStorage.removeItem('medicure.theme.v1');
  });
  afterEach(() => localStorage.removeItem('medicure.theme.v1'));

  it('reprend les réglages du compte dès la réponse de /me (un appareil neuf retrouve tout)', async () => {
    const { prefs } = await setup({ theme: 'dark', pins: ['/caisse/jour'], landing: '/caisse/jour', views: { 'parcours:scope': 'all' } });
    expect(prefs.prefs().pins).toEqual(['/caisse/jour']);
    expect(prefs.view('parcours:scope')).toBe('all');
    expect(prefs.prefs().landing).toBe('/caisse/jour');
  });

  it('applique tout de suite puis envoie en un seul PUT groupé', async () => {
    vi.useFakeTimers();
    try {
      const { http, prefs } = await setup({});
      prefs.patch({ guide: false });
      prefs.setView('labo:file', 'validate');
      expect(prefs.prefs().guide).toBe(false);
      http.expectNone('/api/me/preferences');
      await vi.advanceTimersByTimeAsync(450);
      const req = http.expectOne('/api/me/preferences');
      expect(req.request.method).toBe('PUT');
      expect(req.request.body).toEqual({ guide: false, views: { 'labo:file': 'validate' } });
      req.flush({ preferences: {} });
    } finally {
      vi.useRealTimers();
    }
  });

  it('ne réécrit pas une vue déjà mémorisée à l’identique', async () => {
    const { http, prefs } = await setup({ views: { 'parcours:scope': 'all' } });
    prefs.setView('parcours:scope', 'all');
    http.expectNone('/api/me/preferences');
    expect(prefs.view('labo:file')).toBeUndefined();
  });

  it('en cas de panne réseau, le changement reste en attente et repart avec le suivant', async () => {
    const { http, prefs } = await setup({});
    prefs.patch({ theme: 'dark' });
    const first = prefs.flush();
    http.expectOne('/api/me/preferences').error(new ProgressEvent('error'), { status: 0 });
    await first;
    expect(prefs.prefs().theme).toBe('dark'); // l'écran garde le choix
    prefs.patch({ guide: false });
    const second = prefs.flush();
    const req = http.expectOne('/api/me/preferences');
    expect(req.request.body).toEqual({ theme: 'dark', guide: false });
    req.flush({ preferences: {} });
    await second;
  });

  it('un refus du serveur (422) abandonne le changement et reprend l’état du serveur', async () => {
    const { http, prefs } = await setup({ pins: ['/a'] });
    prefs.patch({ pins: ['//mauvais'] });
    const sent = prefs.flush();
    http.expectOne('/api/me/preferences').flush({ message: 'x' }, { status: 422, statusText: 'Unprocessable' });
    await sent;
    http.expectOne('/api/me/preferences').flush({ preferences: { pins: ['/a'] } });
    await Promise.resolve();
    await Promise.resolve();
    expect(prefs.prefs().pins).toEqual(['/a']);
  });

  it('un compte qui n’a encore rien enregistré reprend les épinglés, le mode découverte et le thème de cet appareil, une seule fois', async () => {
    localStorage.setItem('medicure.nav.pins.7', JSON.stringify(['/caisse/jour', '//mauvais', 12]));
    localStorage.setItem('medicure.guide.7', 'off');
    localStorage.setItem('medicure.theme.v1', 'dark');
    const { http, prefs } = await setup({});
    expect(prefs.prefs()).toEqual({ pins: ['/caisse/jour'], guide: false, theme: 'dark' });
    TestBed.tick();
    expect(localStorage.getItem('medicure.nav.pins.7')).toBeNull();
    expect(localStorage.getItem('medicure.guide.7')).toBeNull();
    const sent = prefs.flush();
    const req = http.expectOne('/api/me/preferences');
    expect(req.request.body).toEqual({ pins: ['/caisse/jour'], guide: false, theme: 'dark' });
    req.flush({ preferences: {} });
    await sent;
  });

  it('le serveur l’emporte sur l’ancien stockage de l’appareil', async () => {
    localStorage.setItem('medicure.nav.pins.7', JSON.stringify(['/ancien']));
    const { prefs } = await setup({ pins: [] });
    TestBed.tick();
    expect(prefs.prefs().pins).toEqual([]); // « aucun épinglé » est un choix
  });

  it('sans personne connectée, rien n’est envoyé', async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const prefs = TestBed.inject(PreferencesService);
    prefs.patch({ theme: 'dark' });
    await prefs.flush();
    http.expectNone('/api/me/preferences');
    expect(prefs.prefs()).toEqual({});
  });

  it('rétablir efface tout côté serveur et à l’écran', async () => {
    const { http, prefs } = await setup({ theme: 'dark', pins: ['/a'] });
    const done = prefs.resetAll();
    const req = http.expectOne((r) => r.url === '/api/me/preferences' && r.method === 'DELETE');
    expect(req.request.params.get('all')).toBe('1');
    req.flush({ preferences: {} });
    await done;
    expect(prefs.prefs()).toEqual({});
  });
});

describe('homeLayout / moveBlock', () => {
  const all = ['post', 'todo', 'screens'] as const;

  it('ordre par défaut, puis ordre choisi ; les blocs que le profil n’a pas disparaissent', () => {
    expect(homeLayout(undefined, [...all]).map((b) => b.key)).toEqual(['post', 'todo', 'screens']);
    expect(homeLayout({ order: ['screens', 'post'] }, [...all]).map((b) => b.key)).toEqual(['screens', 'post', 'todo']);
    expect(homeLayout({ order: ['screens', 'post'] }, ['todo', 'screens']).map((b) => b.key)).toEqual(['screens', 'todo']);
  });

  it('marque les blocs masqués sans les retirer', () => {
    expect(homeLayout({ hidden: ['todo'] }, [...all]).find((b) => b.key === 'todo')?.hidden).toBe(true);
  });

  it('décale un bloc d’un rang, sans sortir de la liste', () => {
    const layout: HomeBlock[] = homeLayout(undefined, [...all]);
    expect(moveBlock(layout, 'post', 1)).toEqual(['todo', 'post', 'screens']);
    expect(moveBlock(layout, 'post', -1)).toBeNull();
    expect(moveBlock(layout, 'screens', 1)).toBeNull();
  });
});
