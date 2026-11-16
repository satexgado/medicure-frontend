import { Permission } from '../models/auth/permission.enum';
import { MAX_PRINCIPAL, NAV_GROUPS, NAV_ITEMS, NavItem, actPermissions } from './nav.config';
import { activeItem, badgeText, buildSections, fold, pathOnly, principalItems, splitDaily } from './nav.util';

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
    const known = new Set<string>(['top', 'footer', 'autres', ...NAV_GROUPS.map((g) => g.id)]);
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
      ['/urgences/visite/9', '/urgences/tableau'],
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
    expect(principal.map((i) => i.primary)).toEqual([0, 0.5, 0.6, 0.7]); // Direction puis Administration passent avant les écrans de soin
    expect(principal.some((i) => i.group === 'top' || i.group === 'footer')).toBe(false);
  });

  it('à rang égal d’importance, le métier passe devant : plus de droits dans le module = plus haut dans « Principal »', () => {
    const items = NAV_ITEMS.filter((i) => ['/maternite/dossiers', '/imagerie/demandes', '/infirmier/soins', '/medecin/suivi'].includes(i.path));
    // Une sage-femme : quatre droits sur la maternité, deux sur l'imagerie, un sur les soins.
    const rights: Record<string, number> = { maternite: 4, imagerie: 2, prescriptions_soins: 1 };
    const affinity = (i: (typeof items)[number]) => rights[i.permissions[0]?.split('.')[0] ?? ''] ?? 0;

    expect(principalItems(items).map((i) => i.path)[0]).not.toBe('/maternite/dossiers'); // sans affinité : le rang décide
    expect(principalItems(items, [], items, affinity).map((i) => i.path)[0]).toBe('/maternite/dossiers');
    // À affinité égale, le rang reste l'ordre de départ.
    expect(principalItems(items, [], items, () => 1).map((i) => i.path)).toEqual(principalItems(items).map((i) => i.path));
  });

  it('suit les permissions de la personne, pas un nom de rôle', () => {
    const caissier = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.CaisseVoir));
    // « Parcours des patients » (écran d'orientation, rang bas) suit les écrans du métier.
    expect(principalItems(caissier).map((i) => i.path)).toEqual(['/caisse/jour', '/caisse/operations', '/parcours']);
    expect(principalItems(NAV_ITEMS.filter((i) => i.permissions.length === 0))).toEqual([]);
  });

  it('met les deux tableaux de la Direction en tête de « Principal » pour une personne qui n\u2019a que ce droit', () => {
    const direction = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.DirectionVoir));
    expect(principalItems(direction).map((i) => i.path)).toEqual(['/direction/generale', '/direction/medicale']);
  });

  it('met les écrans épinglés en tête, complète avec les écrans par défaut jusqu\'à 4, et ignore ceux qu\'on ne voit plus', () => {
    const caisse = NAV_ITEMS.filter((i) => i.permissions.length === 0 || i.permissions.includes(Permission.CaisseVoir));
    const principal = principalItems(caisse, ['/caisse/operations', '/aide', '/pharmacie/catalogue']);
    // La journée épinglée passe devant « À encaisser » ; l'Aide et l'écran non permis sont ignorés.
    expect(principal.map((i) => i.path)).toEqual(['/caisse/operations', '/caisse/jour', '/parcours']);
  });

  it('au-delà de 4 épinglés, seuls les épinglés restent', () => {
    const pins = ['/caisse/jour', '/caisse/operations', '/laboratoire/suivi', '/imagerie/demandes', '/qualite/suivi'];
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

describe('quotidien (droit d’agir) et « Autres écrans »', () => {
  const permsOf = (...granted: Permission[]) => (i: NavItem) => actPermissions(i).length === 0 || actPermissions(i).some((p) => granted.includes(p));
  const seen = (granted: Permission[], practitioner = false) =>
    NAV_ITEMS.filter((i) => (i.permissions.length === 0 || i.permissions.some((p) => granted.includes(p))) && (!i.practitioner || practitioner));

  it('chaque droit d’agir cité par le menu existe dans l’enum des permissions', () => {
    const known = new Set<string>(Object.values(Permission));
    const unknown = NAV_ITEMS.flatMap((i) => [...i.permissions, ...(i.act ?? [])]).filter((p) => !known.has(p));
    expect(unknown).toEqual([]);
  });

  it('une personne en lecture seule à la caisse (direction, comptable) ne reçoit pas « À encaisser » en Principal', () => {
    const visible = seen([Permission.CaisseVoir, Permission.DirectionVoir]);
    const { daily, others } = splitDaily(visible, permsOf(Permission.DirectionVoir));
    // La direction voit aussi le parcours des patients (écran d'orientation) en 3ᵉ position.
    expect(principalItems(daily, [], visible).map((i) => i.path)).toEqual(['/direction/generale', '/direction/medicale', '/parcours']);
    expect(others.map((i) => i.path)).toEqual(['/caisse/jour', '/caisse/impayes', '/caisse/operations', '/caisse/cloture']);
  });

  it('le caissier qui peut encaisser garde la caisse dans son quotidien', () => {
    const visible = seen([Permission.CaisseVoir]);
    const { daily, others } = splitDaily(visible, permsOf(Permission.CaisseCreer, Permission.CaisseModifier, Permission.CashCloseDay));
    expect(principalItems(daily, [], visible)[0].path).toBe('/caisse/jour');
    expect(others).toEqual([]);
  });

  it('un profil qui ne peut agir nulle part garde tout dans son quotidien : le menu ne se replie jamais entièrement', () => {
    const visible = seen([Permission.CaisseVoir, Permission.LaboratoireVoir]);
    const { daily, others } = splitDaily(visible, permsOf());
    expect(others).toEqual([]);
    expect(daily).toHaveLength(visible.length);
  });

  it('« Mes patients » et « Suivi des soins » exigent une fiche praticien', () => {
    const granted = [Permission.DossierMedicalVoir, Permission.PrescriptionsSoinsVoir];
    expect(seen(granted, false).map((i) => i.path)).not.toContain('/medecin/journee');
    expect(seen(granted, false).map((i) => i.path)).not.toContain('/medecin/suivi');
    expect(seen(granted, true).map((i) => i.path)).toEqual(expect.arrayContaining(['/medecin/journee', '/medecin/suivi']));
  });

  it('range les écrans hors quotidien dans une dernière section « Autres écrans », sans doublon avec Principal', () => {
    const visible = seen([Permission.CaisseVoir, Permission.DirectionVoir]);
    const { daily, others } = splitDaily(visible, permsOf(Permission.DirectionVoir));
    const principal = principalItems(daily, [], visible);
    const sections = buildSections(NAV_GROUPS, daily, principal, others);
    expect(sections.at(-1)?.group.id).toBe('autres');
    expect(sections.at(-1)?.items.map((i) => i.path)).toContain('/caisse/jour');
    const shown = sections.flatMap((s) => s.items.map((i) => i.path));
    expect(new Set(shown).size).toBe(shown.length);
  });

  it('un écran épinglé hors quotidien vient quand même en Principal (choix de la personne)', () => {
    const visible = seen([Permission.CaisseVoir, Permission.DirectionVoir]);
    const { daily, others } = splitDaily(visible, permsOf(Permission.DirectionVoir));
    const principal = principalItems(daily, ['/caisse/jour'], visible);
    expect(principal[0].path).toBe('/caisse/jour');
    expect(buildSections(NAV_GROUPS, daily, principal, others).flatMap((s) => s.items.map((i) => i.path))).not.toContain('/caisse/jour');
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
