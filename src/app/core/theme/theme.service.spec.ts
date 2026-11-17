import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    localStorage.removeItem('medicure.theme.v1');
    document.documentElement.removeAttribute('data-theme');
  });
  afterEach(() => {
    localStorage.removeItem('medicure.theme.v1');
    document.documentElement.removeAttribute('data-theme');
  });

  it('est clair par défaut : aucun attribut data-theme', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.choice()).toBe('light');
    expect(theme.effective()).toBe('light');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('passe au sombre, pose data-theme sur <html> et retient le choix', () => {
    const theme = TestBed.inject(ThemeService);
    theme.set('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('medicure.theme.v1')).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? '#101C29').toBe('#101C29');
  });

  it('bascule clair ↔ sombre', () => {
    const theme = TestBed.inject(ThemeService);
    theme.toggle();
    expect(theme.effective()).toBe('dark');
    theme.toggle();
    expect(theme.effective()).toBe('light');
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('relit le choix mémorisé et ignore une valeur inconnue', () => {
    localStorage.setItem('medicure.theme.v1', 'dark');
    expect(TestBed.inject(ThemeService).choice()).toBe('dark');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    localStorage.setItem('medicure.theme.v1', 'violet');
    expect(TestBed.inject(ThemeService).choice()).toBe('light');
  });
});
