import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NAV_ITEMS } from '../../core/navigation/nav.config';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from './nav-model.service';
import { WayfindingBarComponent } from './wayfinding-bar.component';
import { WayfindingService } from './wayfinding.service';

@Component({ template: '' })
class PageComponent {}

async function render() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: PageComponent }]),
      { provide: AuthService, useValue: { locked: signal(false) } },
      { provide: NavModel, useValue: { visible: () => NAV_ITEMS } },
    ],
  });
  TestBed.inject(WayfindingService);
  const router = TestBed.inject(Router);
  const fixture = TestBed.createComponent(WayfindingBarComponent);
  const go = async (url: string): Promise<void> => { await router.navigateByUrl(url); fixture.detectChanges(); };
  return { fixture, el: fixture.nativeElement as HTMLElement, go };
}

describe('WayfindingBarComponent', () => {
  it('rien à afficher sur un écran de liste', async () => {
    const { el, go } = await render();
    await go('/medecin/journee');
    expect(el.querySelector('.wf')).toBeNull();
  });

  it('page de détail : « Retour à… » garde les paramètres de l’écran d’origine, le fil d’Ariane marque la page courante', async () => {
    const { el, go } = await render();
    await go('/caisse/impayes?page=2');
    await go('/caisse/jour?facture=FAC-1711-0006');
    const back = el.querySelector<HTMLAnchorElement>('.wf__back');
    expect(back?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Retour à Impayés');
    expect(back?.getAttribute('href')).toBe('/caisse/impayes?page=2');
    expect(el.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Facture FAC-1711-0006');
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Où vous êtes');
  });
});
