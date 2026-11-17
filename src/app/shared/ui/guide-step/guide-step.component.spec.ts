import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService, AuthUser } from '../../../core/services/auth.service';
import { PreferencesService } from '../../../core/preferences/preferences.service';
import { GuideService } from '../../../core/guide/guide.service';
import { MissingRightComponent } from '../missing-right/missing-right.component';
import { GuideStepComponent } from './guide-step.component';

@Component({
  imports: [GuideStepComponent, MissingRightComponent],
  template: `<mc-guide-step [n]="2">Choisissez le mode.</mc-guide-step><mc-missing-right title="Encaisser" right="Caisse · créer" />`,
})
class HostComponent {}

const user: AuthUser = {
  id: 11, name: 'Test', login: 't', fonction: null, service: null, roles: [], permissions: [], full_access: false, must_change_password: false, mfa_required: false,
};

async function render() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const boot = TestBed.inject(AuthService).bootstrapSession();
  http.expectOne('/api/me').flush(user);
  await boot;
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('mode découverte et droit manquant', () => {
  beforeEach(() => localStorage.removeItem('medicure.guide.11'));

  it('le bandeau d’étape existe tant que le mode découverte est gardé, par compte', async () => {
    const { fixture, el } = await render();
    expect(el.querySelector('.notice')?.textContent).toContain('Étape 2');
    expect(el.querySelector('.notice')?.textContent).toContain('Choisissez le mode.');

    TestBed.inject(GuideService).set(false);
    fixture.detectChanges();
    expect(el.querySelector('.notice')).toBeNull();
    expect(TestBed.inject(PreferencesService).prefs().guide).toBe(false); // réglage du compte, enregistré côté serveur
  });

  it('le bloc « droit manquant » nomme le droit et renvoie vers l’administrateur', async () => {
    const { el } = await render();
    const text = el.querySelector('.mr')?.textContent ?? '';
    expect(text).toContain('Encaisser');
    expect(text).toContain('Caisse · créer');
    expect(text).toContain('administrateur');
  });
});
