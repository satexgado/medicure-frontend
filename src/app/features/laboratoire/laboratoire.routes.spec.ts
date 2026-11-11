import { NAV_ITEMS } from '../../core/navigation/nav.config';
import { LABORATOIRE_ROUTES } from './laboratoire.routes';

describe('LABORATOIRE_ROUTES', () => {
  it('les 5 anciens écrans redirigent vers le tiroir de demande (le suivi reste le seul écran)', () => {
    for (const path of ['prelevements', 'saisie', 'validation', 'corrections', 'compte-rendu']) {
      expect(typeof LABORATOIRE_ROUTES.find((r) => r.path === path)?.redirectTo, path).toBe('function');
    }
    expect(LABORATOIRE_ROUTES.find((r) => r.path === 'suivi')?.loadComponent).toBeDefined();
  });

  it('le menu n’a plus que « Suivi des demandes », avec la pastille de file et les pages du tiroir', () => {
    const labo = NAV_ITEMS.filter((i) => i.path.startsWith('/laboratoire'));
    expect(labo.map((i) => i.path)).toEqual(['/laboratoire/suivi']);
    expect(labo[0].badge).toBe('labQueue');
    expect(labo[0].match).toContain('/laboratoire');
  });
});
