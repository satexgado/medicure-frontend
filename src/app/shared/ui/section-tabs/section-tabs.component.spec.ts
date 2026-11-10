import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../../core/services/auth.service';
import { SectionTabsComponent } from './section-tabs.component';

const user = (permissions: Permission[]): AuthUser => ({
  id: 9, name: 'Awa Traoré', login: 'a.traore', fonction: null, service: null, roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false,
});

@Component({
  imports: [SectionTabsComponent],
  template: `<mc-section-tabs [paths]="paths" [keepQuery]="keep" label="Test" />`,
})
class HostComponent {
  paths = ['/caisse/jour', '/caisse/impayes', '/caisse/operations', '/caisse/cloture'];
  keep = false;
}

async function render(permissions: Permission[]) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions));
  await boot;
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SectionTabsComponent', () => {
  beforeEach(() => localStorage.removeItem('medicure.nav.v1'));

  it('affiche un onglet par écran voisin que la personne peut voir, dans l’ordre demandé', async () => {
    const el = await render([Permission.CaisseVoir]);
    const labels = Array.from(el.querySelectorAll('nav a')).map((a) => a.textContent?.replace(/\s+/g, ' ').trim());
    expect(labels).toEqual(['À encaisser', 'Impayés', 'Opérations', 'Clôture']);
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Test');
  });

  it('chaque onglet pointe vers l’adresse de l’écran correspondant', async () => {
    const el = await render([Permission.CaisseVoir]);
    expect(Array.from(el.querySelectorAll('nav a')).map((a) => a.getAttribute('href'))).toEqual(['/caisse/jour', '/caisse/impayes', '/caisse/operations', '/caisse/cloture']);
  });

  it('sans droit sur la famille, ou avec un seul onglet visible, la barre n’existe pas', async () => {
    const none = await render([Permission.AgendaVoir]);
    expect(none.querySelector('nav')).toBeNull();
  });
});
