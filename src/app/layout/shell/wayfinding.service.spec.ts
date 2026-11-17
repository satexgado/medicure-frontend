import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { NAV_ITEMS } from '../../core/navigation/nav.config';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from './nav-model.service';
import { WayfindingService } from './wayfinding.service';

@Component({ template: '' })
class PageComponent {}

function setup(hidden: string[] = []) {
  const locked = signal(false);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: PageComponent }]),
      { provide: AuthService, useValue: { locked } },
      { provide: NavModel, useValue: { visible: () => NAV_ITEMS.filter((i) => !hidden.includes(i.path)) } },
    ],
  });
  const way = TestBed.inject(WayfindingService);
  const router = TestBed.inject(Router);
  const go = async (url: string): Promise<void> => { await router.navigateByUrl(url); TestBed.tick(); };
  return { way, router, go, locked, title: TestBed.inject(Title) };
}

describe('WayfindingService', () => {
  it('un écran de liste ouvert d’emblée n’a pas de barre ; son titre nomme l’écran', async () => {
    const { way, go, title } = setup();
    await go('/medecin/journee');
    expect(way.bar()).toBeNull();
    expect(title.getTitle()).toBe('Mes patients · Polyclinique Hèrè');
  });

  it('une page de détail ouverte par un lien : retour à l’écran d’origine avec ses paramètres, fil d’Ariane, titre précis', async () => {
    const { way, go, title } = setup();
    await go('/medecin/journee?vue=jour');
    await go('/medecin/patient/MED-000001');
    const bar = way.bar();
    expect(bar?.back).toEqual({ url: '/medecin/journee?vue=jour', label: 'Mes patients', remembered: true });
    expect(bar?.crumbs.map((c) => c.label)).toEqual(['Soins et médical', 'Mes patients', 'Dossier médical MED-000001']);
    expect(title.getTitle()).toBe('Dossier médical MED-000001 · Polyclinique Hèrè');
    // Le fil d'Ariane remonte à l'écran tel qu'on l'a laissé.
    expect(bar?.crumbs[1].url).toBe('/medecin/journee?vue=jour');
  });

  it('lien direct sur un détail : retour à l’écran dont il dépend', async () => {
    const { way, go } = setup();
    await go('/hospitalisation/sejour/12');
    expect(way.bar()?.back).toEqual({ url: '/hospitalisation/plan', label: 'Plan des lits', remembered: false });
  });

  it('un clic dans la barre latérale (data-way="root") repart de zéro : aucun « Retour » sur l’écran atteint', async () => {
    const { way, go } = setup();
    await go('/medecin/journee');
    await go('/medecin/patient/MED-000001');
    const nav = document.createElement('aside');
    nav.setAttribute('data-way', 'root');
    nav.innerHTML = '<a href="/secretariat/agenda">Agenda</a>';
    nav.addEventListener('click', (e) => e.preventDefault());
    document.body.appendChild(nav);
    nav.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    await go('/secretariat/agenda');
    nav.remove();
    expect(way.bar()).toBeNull();
    expect(way.current()?.key).toBe('/secretariat/agenda');
  });

  it('un onglet voisin (data-way="peer") remplace sans empiler : l’origine reste la même', async () => {
    const { way, go } = setup();
    await go('/medecin/journee');
    await go('/medecin/patient/MED-000001');
    const tabs = document.createElement('nav');
    tabs.setAttribute('data-way', 'peer');
    tabs.innerHTML = '<a href="/infirmier/patient/MED-000001">Soins</a>';
    tabs.addEventListener('click', (e) => e.preventDefault());
    document.body.appendChild(tabs);
    tabs.querySelector('a')!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    await go('/infirmier/patient/MED-000001');
    tabs.remove();
    expect(way.bar()?.back?.label).toBe('Mes patients');
    expect(way.bar()?.crumbs.pop()?.label).toBe('Soins MED-000001');
  });

  it('un écran que la personne ne voit pas n’est jamais proposé comme retour : accueil', async () => {
    const { way, go } = setup(['/medecin/journee']);
    await go('/medecin/patient/MED-000001');
    expect(way.bar()?.back).toEqual({ url: '/', label: 'Accueil', remembered: false });
    expect(way.bar()?.crumbs[1].url).toBeNull();
  });

  it('« Reprendre » : les endroits récents, le plus récent d’abord ; vidés au verrouillage et à la fermeture', async () => {
    const { way, go, locked, title } = setup();
    await go('/medecin/journee');
    await go('/medecin/patient/MED-000001');
    expect(way.recent().map((p) => p.label)).toEqual(['Dossier médical MED-000001', 'Mes patients']);
    locked.set(true);
    TestBed.tick();
    expect(title.getTitle()).toBe('Polyclinique Hèrè de Kati');
    way.clear();
    expect(way.recent()).toEqual([]);
    expect(way.current()).toBeNull();
    way.leave();
    expect(title.getTitle()).toBe('Polyclinique Hèrè de Kati');
  });

  it('`resume` rouvre l’endroit récent par son adresse complète', async () => {
    const { way, go, router } = setup();
    await go('/caisse/jour?facture=FAC-1');
    await go('/medecin/journee');
    const target = way.recent().find((p) => p.detail === 'Facture FAC-1')!;
    way.resume(target);
    await new Promise((r) => setTimeout(r));
    expect(router.url).toBe('/caisse/jour?facture=FAC-1');
  });

  it('après un verrouillage puis un déverrouillage, l’endroit affiché est retrouvé (titre et repli de « Retour »)', async () => {
    const { way, go, locked, title } = setup();
    await go('/medecin/patient/MED-000001');
    locked.set(true);
    TestBed.tick();
    way.clear();
    locked.set(false);
    TestBed.tick();
    expect(way.current()?.key).toBe('/medecin/patient/MED-000001');
    expect(title.getTitle()).toBe('Dossier médical MED-000001 · Polyclinique Hèrè');
    expect(way.bar()?.back?.label).toBe('Mes patients');
  });
});
