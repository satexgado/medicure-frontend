import { Permission } from '../../core/models/auth/permission.enum';
import { NAV_ITEMS } from '../../core/navigation/nav.config';
import { INFIRMIER_ROUTES } from './infirmier.routes';

describe('INFIRMIER_ROUTES', () => {
  const children = INFIRMIER_ROUTES[0].children ?? [];
  const needs = (path: string) => (children.find((r) => r.path === path)?.data?.['permissions'] as Permission[] | undefined) ?? [];

  it('chaque écran exige au moins ce que demande la route serveur qui le nourrit', () => {
    expect(needs('soins')).toEqual([Permission.PrescriptionsSoinsVoir]);
    // L'écran « Patient » s'ouvre avec l'un OU l'autre droit ; chaque onglet dit lui-même celui qui manque.
    expect(needs('patient/:code')).toEqual([Permission.PrescriptionsSoinsVoir, Permission.DossierMedicalVoir]);
  });

  it('le menu exige les mêmes droits que la route : personne ne voit un écran qu\'il ne peut pas ouvrir, ni l\'inverse', () => {
    const entry = NAV_ITEMS.find((i) => i.path === '/infirmier/soins');
    expect(entry?.permissions).toEqual(needs('soins'));
  });

  it('constantes, courbes et transmissions ne sont plus des écrans du menu : ils redirigent vers l\'écran « Patient »', () => {
    for (const path of ['constantes', 'courbes', 'transmissions']) {
      expect(NAV_ITEMS.find((i) => i.path === `/infirmier/${path}`), path).toBeUndefined();
      expect(typeof children.find((r) => r.path === path)?.redirectTo, path).toBe('function');
    }
    expect(NAV_ITEMS.find((i) => i.path === '/infirmier/soins')?.match).toContain('/infirmier/patient');
  });

  it("les conflits de synchronisation exigent « modifier » : l'API qui les sert le refuse à une simple lecture", () => {
    expect(needs('conflits')).toEqual([Permission.DossierMedicalModifier]);
  });
});
