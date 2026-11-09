import { Permission } from '../models/auth/permission.enum';
import { MAX_PRINCIPAL, NAV_GROUPS, NAV_ITEMS, NavItem } from './nav.config';
import { activeItem, badgeText, buildSections, fold, pathOnly, principalItems } from './nav.util';

const item = (path: string): NavItem => {
  const found = NAV_ITEMS.find((i) => i.path === path);
  if (!found) throw new Error(`entrée absente : ${path}`);
  return found;
};

describe('nav.config', () => {
  it('chaque entrée a une icône, un libellé et une adresse uniques', () => {
    for (const key of ['icon', 'label', 'path'] as const) {
      const values = NAV_ITEMS.map((i) => i[key]);
      expect(values.filter((v, n) => values.indexOf(v) !== n), `doublons de ${key}`).toEqual([]);
    }
  });

  it('chaque entrée appartient à une section connue et les rangs du bloc « Principal » sont uniques', () => {
    const known = new Set<string>(['top', 'footer', ...NAV_GROUPS.map((g) => g.id)]);
    expect(NAV_ITEMS.filter((i) => !known.has(i.group)).map((i) => i.path)).toEqual([]);
    const ranks = NAV_ITEMS.map((i) => i.primary).filter((r): r is number => r !== undefined);
    expect(new Set(ranks).size).toBe(ranks.length);
  });
});

describe('activeItem', () => {
  const all = NAV_ITEMS;

  it("rattache chaque page de détail à son entrée parente (auparavant aucune entrée n'était surlignée)", () => {
    const cases: [string, string][] = [
      ['/medecin/patient/MED-000001', '/medecin/journee'],
      ['/medecin/consultation/12', '/medecin/journee'],
      ['/bloc/intervention/3', '/bloc/planning'],
      ['/hospitalisation/sejour/4', '/hospitalisation/plan'],
      ['/hospitalisation/sortie/4', '/hospitalisation/plan'],
      ['/urgences/fiche/9', '/urgences/tableau'],
      ['/urgences/arrivee', '/urgences/tableau'],
      ['/maternite/dossier/2', '/maternite/dossiers'],
      ['/patients/MED-000001', '/patients'],
      ['/qualite/incident/5', '/qualite/suivi'],
      ['/admin/referentiels/pharmacie', '/admin/referentiels'],
      ['/aide/administration', '/aide'],
      ['/imagerie/compte-rendu/7', '/imagerie/demandes'],
    ];
    for (const [url, expected] of cases) expect(activeItem(url, all)?.path, url).toBe(expected);
  });

  it("choisit l'entrée la plus précise et ignore paramètres, fragment et barre finale", () => {
    expect(activeItem('/patients/nouveau', all)?.path).toBe('/patients/nouveau');
    expect(activeItem('/patients/doublons?page=2#haut', all)?.path).toBe('/patients/doublons');
    expect(activeItem('/caisse/jour/', all)?.path).toBe('/caisse/jour');
    expect(pathOnly('/a/b/?x=1')).toBe('/a/b');
  });

  it("n'applique l'accueil qu'à l'adresse exacte et ne surligne rien hors du menu visible", () => {
    expect(activeItem('/', all)?.path).toBe('/');
    expect(activeItem('/inconnu', all)).toBeNull();
    // Un préfixe de mot ne suffit pas : /patientsX n'est pas /patients.
    expect(activeItem('/patientsX', all)).toBeNull();
    // Sans le droit, l'entrée n'existe pas pour cette personne : rien n'est surligné.
    expect(activeItem('/caisse/jour', [item('/')])).toBeNull();
  });
});

describe('bloc « Principal » et sections', () => {
  it('garde les 4 premières entrées visibles par rang, hors Accueil / Aide / Compte', () => {
    const principal = principalItems(NAV_ITEMS);
    expect(principal).toHaveLength(MAX_PRINCIPAL);
    expect(principal.map((i) => i.primary)).toEqual([0, 0.5, 1, 2]); // la Direction passe avant les écrans de soin
    expect(principal.some((i) => i.group === 'top' || i.group === 'footer')).toBe(false);
  });

  it('suit les permissions de la personne, pas un nom de rôle', () => {
    const caissier = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.CaisseVoir));
    expect(principalItems(caissier).map((i) => i.path)).toEqual(['/caisse/jour']);
    expect(principalItems(NAV_ITEMS.filter((i) => i.permissions.length === 0))).toEqual([]);
  });

  it('met les deux tableaux de la Direction en tête de « Principal » pour une personne qui n\u2019a que ce droit', () => {
    const direction = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.DirectionVoir));
    expect(principalItems(direction).map((i) => i.path)).toEqual(['/direction/generale', '/direction/medicale']);
  });

  it('met les écrans épinglés en tête, complète avec les écrans par défaut jusqu\'à 4, et ignore ceux qu\'on ne voit plus', () => {
    const caisse = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.CaisseVoir));
    const principal = principalItems(caisse, ['/caisse/cloture', '/aide', '/pharmacie/catalogue']);
    // La clôture épinglée passe devant « À encaisser » (seul écran par défaut visible) ; l'Aide et l'écran non permis sont ignorés.
    expect(principal.map((i) => i.path)).toEqual(['/caisse/cloture', '/caisse/jour']);
  });

  it('au-delà de 4 épinglés, seuls les épinglés restent', () => {
    const pins = ['/caisse/jour', '/caisse/impayes', '/caisse/operations', '/caisse/cloture', '/qualite/suivi'];
    const principal = principalItems(NAV_ITEMS, pins);
    expect(principal.map((i) => i.path)).toEqual(pins);
  });

  it('affiche chaque entrée une seule fois : celles du bloc « Principal » quittent leur section', () => {
    const principal = principalItems(NAV_ITEMS);
    const sections = buildSections(NAV_GROUPS, NAV_ITEMS, principal);
    const shown = sections.flatMap((s) => s.items.map((i) => i.path));
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown.filter((p) => principal.some((i) => i.path === p))).toEqual([]);
    expect(sections.every((s) => s.items.length > 0)).toBe(true);
  });
});

describe('utilitaires', () => {
  it('plafonne la pastille à 99+', () => {
    expect(badgeText(7)).toBe('7');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('compare sans accents ni majuscules', () => {
    expect(fold('Prélèvements')).toBe('prelevements');
    expect(fold("Hèrè")).toBe('here');
  });
});
