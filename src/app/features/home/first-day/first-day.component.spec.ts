import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../../core/services/auth.service';
import { FirstDayComponent, doneDay } from './first-day.component';

const USER: AuthUser = {
  id: 9, name: 'Oumou Ballo', login: 'o.ballo', fonction: 'Pharmacienne', service: 'Pharmacie', roles: ['Rôle libre'],
  permissions: [Permission.PharmacieVoir, Permission.PharmacieCreer], full_access: false, must_change_password: false, mfa_required: false,
};

describe('doneDay', () => {
  it('écrit le jour du premier geste, ou « Fait » quand la date est inconnue (réglage d’espace)', () => {
    expect(doneDay('2026-11-02T08:00:00+00:00')).toMatch(/^Fait le 2 nov/);
    expect(doneDay(null)).toBe('Fait');
    expect(doneDay('pas une date')).toBe('Fait');
  });
});

describe('FirstDayComponent', () => {
  async function render() {
    TestBed.configureTestingModule({ imports: [FirstDayComponent], providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);
    const boot = auth.bootstrapSession();
    http.expectOne('/api/me').flush(USER);
    await boot;
    const fixture = TestBed.createComponent(FirstDayComponent);
    fixture.componentRef.setInput('chapter', { slug: 'pharmacie', title: 'Pharmacie' });
    fixture.componentRef.setInput('steps', ['Dispensation : les ordonnances validées.', 'Le stock se lit par lot.', 'Inventaire en fin de mois.']);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, fixture, http };
  }

  it('sans réponse du serveur, retombe sur les trois repères de l’aide (jamais une carte vide ni une fausse progression)', async () => {
    const { el, fixture, http } = await render();
    http.expectOne('/api/me/onboarding').flush('x', { status: 500, statusText: 'Erreur' });
    fixture.detectChanges();
    expect(el.querySelector('.fd__count')).toBeNull();
    expect(el.querySelector('[role=progressbar]')).toBeNull();
    expect(el.querySelectorAll('.fd__tips-list li')).toHaveLength(3);
    expect(el.textContent).toContain('Premiers pas');
  });

  it('avec les gestes du serveur, garde les repères du métier dans un bloc replié', async () => {
    const { el, fixture, http } = await render();
    http.expectOne('/api/me/onboarding').flush({
      tasks: [{ key: 'ph_dispense', title: 'Délivrer une ordonnance', hint: 'Seules les ordonnances validées apparaissent.', path: '/pharmacie/dispensation', done: false, done_at: null }],
      done: 0, total: 1,
    });
    fixture.detectChanges();
    expect(el.querySelector('#fd-title')?.textContent).toContain('Votre première journée');
    const tips = el.querySelector('details.fd__tips');
    expect(tips).not.toBeNull();
    expect((tips as HTMLDetailsElement).open).toBe(false);
    expect(tips?.querySelectorAll('li')).toHaveLength(3);
  });
});
