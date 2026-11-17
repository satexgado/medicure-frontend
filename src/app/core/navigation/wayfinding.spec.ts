import { NAV_ITEMS } from './nav.config';
import { RECENT_MAX, TRAIL_MAX, advanceTrail, backTarget, crumbsOf, describePlace, rememberRecent, showsBar, titleOf } from './wayfinding';

const place = (url: string) => describePlace(url, NAV_ITEMS);
const all = () => true;

describe('describePlace', () => {
  it('reconnaît un écran du menu : pas de détail, pas de repli', () => {
    const p = place('/medecin/journee');
    expect(p.entry?.label).toBe('Mes patients');
    expect(p.detail).toBeNull();
    expect(p.deep).toBe(false);
    expect(p.parent).toBeNull();
    expect(p.label).toBe('Mes patients');
  });

  it('nomme une page de détail par son code, jamais par un nom', () => {
    const p = place('/medecin/patient/MED-005041?rdv=11244');
    expect(p.detail).toBe('Dossier médical MED-005041');
    expect(p.deep).toBe(true);
    expect(p.entry?.label).toBe('Mes patients');
    expect(p.parent).toEqual({ url: '/medecin/journee', label: 'Mes patients' });
    expect(p.url).toBe('/medecin/patient/MED-005041?rdv=11244');
  });

  it('distingue les vues du patient et ne prend pas « nouveau » ou « doublons » pour un dossier', () => {
    expect(place('/patients/MED-000001').detail).toBe('Fiche patient MED-000001');
    expect(place('/patients/MED-000001/historique').detail).toBe('Historique MED-000001');
    expect(place('/patients/MED-000001/modifier').detail).toBe('Corriger la fiche MED-000001');
    expect(place('/infirmier/patient/MED-000001?onglet=courbes').detail).toBe('Soins MED-000001');
    expect(place('/patients/nouveau').detail).toBeNull();
    expect(place('/patients/doublons').detail).toBeNull();
  });

  it('un tiroir ouvert par paramètre est un détail de l’écran, et sa clé le distingue de la liste', () => {
    const list = place('/caisse/jour');
    const drawer = place('/caisse/jour?facture=FAC-1711-0006');
    expect(drawer.detail).toBe('Facture FAC-1711-0006');
    expect(drawer.key).not.toBe(list.key);
    expect(drawer.parent?.url).toBe('/caisse/jour');
    expect(place('/laboratoire/suivi?demande=DEM-1711-0002').detail).toBe('Demande DEM-1711-0002');
    // Un autre paramètre ne crée pas de détail.
    expect(place('/caisse/jour?q=dupont').detail).toBeNull();
  });

  it('`?from=` nomme l’écran de repli quand l’historique de la session est vide', () => {
    expect(place('/infirmier/patient/MED-000001?from=lits').parent).toEqual({ url: '/hospitalisation/plan', label: 'Plan des lits' });
    expect(place('/infirmier/patient/MED-000001?from=inconnu').parent?.url).toBe('/infirmier/soins');
  });

  it('chaque page de détail du personnel se rattache à un écran du menu', () => {
    const urls = [
      '/bloc/intervention/3', '/hospitalisation/sejour/12', '/hospitalisation/sortie/12', '/imagerie/programmer/4', '/imagerie/compte-rendu/4',
      '/maternite/dossier/2', '/qualite/incident/7', '/urgences/visite/9', '/medecin/consultation/5', '/infirmier/conflits',
    ];
    for (const u of urls) {
      const p = place(u);
      expect(p.entry).not.toBeNull();
      expect(p.detail).not.toBeNull();
    }
  });
});

describe('advanceTrail', () => {
  const list = place('/medecin/journee');
  const dossier = place('/medecin/patient/MED-000001');
  const soins = place('/infirmier/patient/MED-000001');
  const agenda = place('/secretariat/agenda');

  it('un lien de l’écran empile : on se souvient d’où l’on vient', () => {
    const s1 = advanceTrail([], list, 'push');
    const s2 = advanceTrail(s1, dossier, 'push');
    expect(s2.map((p) => p.key)).toEqual([list.key, dossier.key]);
    expect(s2[1].drill).toBe(true);
    expect(s1[0].drill).toBe(false);
  });

  it('le menu (root) repart de zéro', () => {
    const s = advanceTrail(advanceTrail([], list, 'push'), dossier, 'push');
    expect(advanceTrail(s, agenda, 'root').map((p) => p.key)).toEqual([agenda.key]);
  });

  it('un onglet voisin (peer) remplace l’endroit courant et garde l’origine', () => {
    const s = advanceTrail(advanceTrail([], list, 'push'), dossier, 'push');
    const t = advanceTrail(s, soins, 'peer');
    expect(t.map((p) => p.key)).toEqual([list.key, soins.key]);
    expect(t[1].drill).toBe(true);
  });

  it('revenir sur un endroit déjà traversé le retrouve au lieu de le doubler, avec sa nouvelle adresse', () => {
    const s = advanceTrail(advanceTrail([], list, 'push'), dossier, 'push');
    const back = { ...list, url: '/medecin/journee?filtre=1' };
    const t = advanceTrail(s, back, 'push');
    expect(t).toHaveLength(1);
    expect(t[0].url).toBe('/medecin/journee?filtre=1');
  });

  it('même endroit, autre paramètre (onglet) : remplacé, pas empilé', () => {
    const s = advanceTrail(advanceTrail([], list, 'push'), dossier, 'push');
    const t = advanceTrail(s, { ...dossier, url: '/medecin/patient/MED-000001?onglet=x' }, 'push');
    expect(t).toHaveLength(2);
    expect(t[1].url).toContain('onglet=x');
    expect(t[1].drill).toBe(true);
  });

  it('Précédent/Suivant vers un endroit inconnu repart de lui seul (on ne devine pas d’où l’on vient)', () => {
    const s = advanceTrail([], list, 'push');
    expect(advanceTrail(s, dossier, 'pop').map((p) => p.key)).toEqual([dossier.key]);
    expect(advanceTrail(s, dossier, 'pop')[0].drill).toBe(false);
  });

  it('« Retour » voulu (resume) dépile jusqu’à l’endroit', () => {
    let s = advanceTrail([], list, 'push');
    s = advanceTrail(s, dossier, 'push');
    s = advanceTrail(s, soins, 'push');
    expect(advanceTrail(s, dossier, 'resume').map((p) => p.key)).toEqual([list.key, dossier.key]);
  });

  it('la pile est bornée', () => {
    let s: ReturnType<typeof advanceTrail> = [];
    for (let i = 0; i < TRAIL_MAX + 5; i++) s = advanceTrail(s, place(`/hospitalisation/sejour/${i}`), 'push');
    expect(s).toHaveLength(TRAIL_MAX);
    expect(s[s.length - 1].detail).toBe(`Séjour n° ${TRAIL_MAX + 4}`);
  });
});

describe('backTarget', () => {
  const list = place('/medecin/journee');
  const dossier = place('/medecin/patient/MED-000001');

  it('prend l’endroit d’où l’on vient, avec ses paramètres', () => {
    const stack = advanceTrail(advanceTrail([], { ...list, url: '/medecin/journee?x=1' }, 'push'), dossier, 'push');
    expect(backTarget(stack, all)).toEqual({ url: '/medecin/journee?x=1', label: 'Mes patients', remembered: true });
  });

  it('sans historique (lien direct, rechargement) : l’écran dont dépend la page', () => {
    expect(backTarget([dossier], all)).toEqual({ url: '/medecin/journee', label: 'Mes patients', remembered: false });
  });

  it('si la personne ne peut pas ouvrir l’écran parent, retour à l’accueil (jamais un lien mort)', () => {
    expect(backTarget([dossier], (path) => path !== '/medecin/journee')).toEqual({ url: '/', label: 'Accueil', remembered: false });
  });

  it('un écran de liste sans historique n’a pas de retour', () => {
    expect(backTarget([list], all)).toBeNull();
  });
});

describe('crumbsOf et showsBar', () => {
  it('page de détail : domaine, écran (lien) puis détail (ici)', () => {
    const crumbs = crumbsOf(place('/medecin/patient/MED-000001'), all);
    expect(crumbs).toEqual([
      { label: 'Soins et médical', url: null, current: false },
      { label: 'Mes patients', url: '/medecin/journee', current: false },
      { label: 'Dossier médical MED-000001', url: null, current: true },
    ]);
  });

  it('l’écran parent n’est un lien que si la personne peut l’ouvrir', () => {
    const crumbs = crumbsOf(place('/medecin/patient/MED-000001'), () => false);
    expect(crumbs[1].url).toBeNull();
  });

  it('la barre n’existe que pour une page de détail ou un écran atteint par un lien', () => {
    const list = place('/medecin/journee');
    expect(showsBar(list)).toBe(false);
    expect(showsBar({ ...list, drill: true })).toBe(true);
    expect(showsBar(place('/medecin/patient/MED-000001'))).toBe(true);
    expect(showsBar({ ...place('/'), drill: true })).toBe(false);
    expect(showsBar(null)).toBe(false);
  });
});

describe('titleOf et rememberRecent', () => {
  it('le titre de l’onglet commence par l’endroit précis, sans nom de personne', () => {
    expect(titleOf(place('/medecin/patient/MED-000001'))).toBe('Dossier médical MED-000001 · Polyclinique Hèrè');
    expect(titleOf(place('/medecin/journee'))).toBe('Mes patients · Polyclinique Hèrè');
    expect(titleOf(place('/une/adresse/inconnue'))).toBe('Polyclinique Hèrè de Kati');
    expect(titleOf(null)).toBe('Polyclinique Hèrè de Kati');
  });

  it('les endroits récents : le plus récent d’abord, sans doublon, accueil exclu, bornés', () => {
    let r = rememberRecent([], place('/medecin/journee'));
    r = rememberRecent(r, place('/medecin/patient/MED-000001'));
    r = rememberRecent(r, place('/'));
    r = rememberRecent(r, { ...place('/medecin/journee'), url: '/medecin/journee?x=1' });
    expect(r.map((p) => p.key)).toEqual(['/medecin/journee', '/medecin/patient/MED-000001']);
    expect(r[0].url).toBe('/medecin/journee?x=1');
    for (let i = 0; i < RECENT_MAX + 4; i++) r = rememberRecent(r, place(`/hospitalisation/sejour/${i}`));
    expect(r).toHaveLength(RECENT_MAX);
  });
});
