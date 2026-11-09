import { Permission } from '../../core/models/auth/permission.enum';
import { NAV_ITEMS } from '../../core/navigation/nav.config';
import { INFIRMIER_ROUTES } from './infirmier.routes';

describe('INFIRMIER_ROUTES', () => {
  const children = INFIRMIER_ROUTES[0].children ?? [];
  const needs = (path: string) => (children.find((r) => r.path === path)?.data?.['permissions'] as Permission[] | undefined) ?? [];

  it('chaque écran exige au moins ce que demande la route serveur qui le nourrit', () => {
    expect(needs('soins')).toEqual([Permission.PrescriptionsSoinsVoir]);
    expect(needs('constantes')).toEqual([Permission.DossierMedicalVoir]);
    expect(needs('courbes')).toEqual([Permission.DossierMedicalVoir]);
    expect(needs('transmissions')).toEqual([Permission.DossierMedicalVoir]);
  });

  it('le menu exige les mêmes droits que la route : personne ne voit un écran qu\'il ne peut pas ouvrir, ni l\'inverse', () => {
    for (const path of ['soins', 'constantes', 'courbes', 'transmissions']) {
      const entry = NAV_ITEMS.find((i) => i.path === `/infirmier/${path}`);
      expect(entry?.permissions, path).toEqual(needs(path));
    }
  });

  it("les conflits de synchronisation exigent « modifier » : l'API qui les sert le refuse à une simple lecture", () => {
    expect(needs('conflits')).toEqual([Permission.DossierMedicalModifier]);
  });
});
