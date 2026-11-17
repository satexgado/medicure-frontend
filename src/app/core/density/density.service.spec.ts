import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, AuthUser } from '../services/auth.service';
import { UserPrefs } from '../preferences/preferences.service';
import { DensityService } from './density.service';

const DEVICE = 'medicure.density.device.v1';
const CACHE = 'medicure.density.v1';
const attr = () => document.documentElement.getAttribute('data-density');

const user = (preferences?: UserPrefs): AuthUser => ({
  id: 7, name: 'Awa Traoré', login: 'a.traore', fonction: null, service: null, roles: [], permissions: [], full_access: false, must_change_password: false, mfa_required: false, preferences,
});

async function setup(preferences?: UserPrefs) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  if (preferences) {
    const boot = TestBed.inject(AuthService).bootstrapSession();
    http.expectOne('/api/me').flush(user(preferences));
    await boot;
  }
  const density = TestBed.inject(DensityService);
  TestBed.tick();
  return { http, density };
}

describe('DensityService (confort d’affichage)', () => {
  beforeEach(() => {
    localStorage.removeItem(DEVICE);
    localStorage.removeItem(CACHE);
    document.documentElement.removeAttribute('data-density');
    document.getElementById('density-css')?.remove();
  });
  afterEach(() => {
    localStorage.removeItem(DEVICE);
    localStorage.removeItem(CACHE);
    document.documentElement.removeAttribute('data-density');
    document.getElementById('density-css')?.remove();
  });

  it('est « Normal » par défaut : aucun attribut data-density et aucune feuille d’échelles téléchargée', async () => {
    const { density } = await setup();
    expect(density.effective()).toBe('standard');
    expect(attr()).toBeNull();
    expect(document.getElementById('density-css')).toBeNull();
  });

  it('charge la feuille des échelles une seule fois, au premier réglage autre que « Normal »', async () => {
    const { density } = await setup();
    density.setDevice('large');
    TestBed.tick();
    density.setDevice('compact');
    TestBed.tick();
    expect(document.querySelectorAll('link#density-css')).toHaveLength(1);
    expect(document.getElementById('density-css')?.getAttribute('href')).toBe('density.css');
  });

  it('applique le choix du compte dès la réponse de /me (un autre poste s’aligne à la connexion)', async () => {
    const { density } = await setup({ density: 'large' });
    expect(density.account()).toBe('large');
    expect(density.effective()).toBe('large');
    expect(attr()).toBe('large');
    expect(localStorage.getItem(CACHE)).toBe('large');
  });

  it('le choix de l’appareil l’emporte sur celui du compte, et « comme mon compte » le rend au compte', async () => {
    const { density } = await setup({ density: 'large' });
    density.setDevice('compact');
    TestBed.tick();
    expect(density.effective()).toBe('compact');
    expect(attr()).toBe('compact');
    expect(localStorage.getItem(DEVICE)).toBe('compact');

    density.setDevice(null);
    TestBed.tick();
    expect(density.effective()).toBe('large');
    expect(localStorage.getItem(DEVICE)).toBeNull();
  });

  it('un appareil peut forcer « Normal » contre un compte en « Grand »', async () => {
    const { density } = await setup({ density: 'large' });
    density.setDevice('standard');
    TestBed.tick();
    expect(density.effective()).toBe('standard');
    expect(attr()).toBeNull();
  });

  it('relit le choix de l’appareil au démarrage et ignore une valeur inconnue', async () => {
    localStorage.setItem(DEVICE, 'large');
    expect((await setup()).density.device()).toBe('large');
    TestBed.resetTestingModule();
    localStorage.setItem(DEVICE, 'gigantesque');
    expect((await setup()).density.device()).toBeNull();
  });

  it('règle le compte par le service des préférences : « Normal » retire le réglage', async () => {
    vi.useFakeTimers();
    try {
      const { http, density } = await setup({});
      density.setAccount('large');
      TestBed.tick();
      expect(attr()).toBe('large');
      await vi.advanceTimersByTimeAsync(450);
      const first = http.expectOne('/api/me/preferences');
      expect(first.request.body).toEqual({ density: 'large' });
      first.flush({ preferences: { density: 'large' } });

      density.setAccount('standard');
      TestBed.tick();
      expect(attr()).toBeNull();
      await vi.advanceTimersByTimeAsync(450);
      const second = http.expectOne('/api/me/preferences');
      expect(second.request.body).toEqual({ density: null });
      second.flush({ preferences: {} });
    } finally {
      vi.useRealTimers();
    }
  });
});
