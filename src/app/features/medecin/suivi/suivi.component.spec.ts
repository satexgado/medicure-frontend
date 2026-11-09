import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SuiviComponent } from './suivi.component';

function open(status: number, body: object) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(SuiviComponent);
  fixture.detectChanges();
  http.expectOne('/api/doctor/care-tasks').flush(body, { status, statusText: 'x' });
  fixture.detectChanges();
  return { text: (fixture.nativeElement as HTMLElement).textContent ?? '', http };
}

describe('SuiviComponent (messages d’accès)', () => {
  it('un refus de droit est expliqué avec le message du serveur, sans faux « vérifiez votre connexion »', () => {
    const { text } = open(403, { message: 'Aucun profil de médecin n’est associé à votre compte.' });
    expect(text).toContain('Cet écran n’est pas pour votre profil');
    expect(text).toContain('Aucun profil de médecin');
    expect(text).not.toContain('Vérifiez votre connexion');
  });

  it('une vraie panne garde le message de connexion', () => {
    const { text } = open(500, {});
    expect(text).toContain('Le suivi n’a pas pu être chargé');
    expect(text).toContain('Vérifiez votre connexion');
  });
});
