import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RoleSignalsService } from './role-signals.service';

describe('RoleSignalsService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { service: TestBed.inject(RoleSignalsService), http: TestBed.inject(HttpTestingController) };
  }

  it('lit les signaux du serveur ; une clé absente veut dire « rien à faire »', () => {
    const { service, http } = setup();
    service.refresh();
    http.expectOne('/api/me/signals').flush({ signals: { erLate: { count: 4, first: 'SANOGO M. · attend depuis 2 h 10' } } });
    expect(service.count('erLate')).toBe(4);
    expect(service.first('erLate')).toContain('SANOGO M.');
    expect(service.count('imagingWork')).toBe(0);
    expect(service.first('imagingWork')).toBeNull();
  });

  it('une panne réseau garde les derniers chiffres connus', () => {
    const { service, http } = setup();
    service.refresh();
    http.expectOne('/api/me/signals').flush({ signals: { expensesDue: { count: 2, first: null } } });
    service.refresh();
    http.expectOne('/api/me/signals').flush('x', { status: 500, statusText: 'Erreur' });
    expect(service.count('expensesDue')).toBe(2);
  });

  it('se vide au verrouillage ou à la déconnexion', () => {
    const { service, http } = setup();
    service.refresh();
    http.expectOne('/api/me/signals').flush({ signals: { postpartumDue: { count: 1, first: 'SIDIBÉ F.' } } });
    service.clear();
    expect(service.count('postpartumDue')).toBe(0);
  });
});
