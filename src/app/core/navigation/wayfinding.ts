import { GROUP_LABEL, NAV_ITEMS, NavItem } from './nav.config';
import { activeItem, pathOnly } from './nav.util';

/**
 * Se repérer dans l'application : SEULE définition de « où suis-je », « d'où je viens » et « comment s'appelle cet endroit ».
 * Fonctions pures (aucune dépendance Angular) lues par `WayfindingService` : fil d'Ariane, bouton « Retour à… », titre de l'onglet du navigateur,
 * « Reprendre » du saut rapide. Rien n'y est écrit en dur sur un rôle : les droits ne servent qu'à décider quel lien est cliquable (côté service).
 * Aucune donnée de santé : seuls des codes (MED-…, FAC-…, DEM-…) et des numéros entrent dans un libellé, jamais un nom.
 */

/** Comment on est arrivé : `root` (menu, saut rapide vers un écran : on repart de zéro), `peer` (onglet voisin : on remplace), `push` (lien d'un écran : on empile), `resume` (retour voulu), `pop` (Précédent/Suivant du navigateur). */
export type Way = 'root' | 'peer' | 'push' | 'resume' | 'pop';

/** Un endroit de l'application : un écran, ou le détail ouvert dans un écran. */
export interface Place {
  /** Identité de l'endroit : adresse sans paramètres (+ le détail ouvert par paramètre, `?facture=FAC-…`). Deux endroits de même clé sont le même endroit. */
  key: string;
  /** Dernière adresse complète vue pour cet endroit (paramètres compris : onglet, recherche, filtre), pour y revenir tel qu'on l'a laissé. */
  url: string;
  /** Nom court : le détail s'il y en a un (« Dossier médical MED-000123 »), sinon le nom de l'écran. */
  label: string;
  /** Le détail seul (null sur un écran de liste). */
  detail: string | null;
  /** Écran du menu auquel l'endroit se rattache. */
  entry: NavItem | null;
  /** Page de détail (plus profonde que l'écran du menu). */
  deep: boolean;
  /** Atteint depuis un autre écran par un lien : le « Retour » s'affiche même sur un écran de liste. */
  drill: boolean;
  /** Où remonter faute d'historique (rechargement, lien direct) : l'écran d'origine nommé par `?from=`, sinon l'écran du menu. */
  parent: { url: string; label: string } | null;
}

/** Écrans nommés par `?from=` (hérité du lien de retour de l'écran de soins) : ils servent de parent quand l'historique de la session est vide. */
const FROM_ORIGINS: Record<string, { url: string; label: string }> = {
  lits: { url: '/hospitalisation/plan', label: 'Plan des lits' },
  urgences: { url: '/urgences/tableau', label: 'Tableau des urgences' },
  recherche: { url: '/patients', label: 'Recherche de patients' },
  parcours: { url: '/parcours', label: 'Parcours des patients' },
};

type Namer = (m: RegExpExecArray) => string;

/** Pages de détail : adresse → nom. Une nouvelle page de détail s'ajoute ici (et dans les routes), jamais ailleurs. */
const DETAILS: Array<[RegExp, Namer]> = [
  [/^\/patients\/([^/]+)\/historique$/, (m) => `Historique ${m[1]}`],
  [/^\/patients\/([^/]+)\/modifier$/, (m) => `Corriger la fiche ${m[1]}`],
  [/^\/patients\/(?!nouveau$|doublons$)([^/]+)$/, (m) => `Fiche patient ${m[1]}`],
  [/^\/medecin\/patient\/([^/]+)$/, (m) => `Dossier médical ${m[1]}`],
  [/^\/medecin\/consultation\/([^/]+)$/, () => 'Consultation'],
  [/^\/infirmier\/patient\/([^/]+)$/, (m) => `Soins ${m[1]}`],
  [/^\/infirmier\/conflits$/, () => 'Conflits de synchronisation'],
  [/^\/hospitalisation\/sejour\/([^/]+)$/, (m) => `Séjour n° ${m[1]}`],
  [/^\/hospitalisation\/sortie\/([^/]+)$/, (m) => `Sortie du séjour n° ${m[1]}`],
  [/^\/urgences\/visite\/([^/]+)$/, (m) => `Visite n° ${m[1]}`],
  [/^\/imagerie\/programmer\/([^/]+)$/, () => 'Programmation de l’examen'],
  [/^\/imagerie\/compte-rendu\/([^/]+)$/, () => 'Compte rendu d’imagerie'],
  [/^\/bloc\/intervention\/([^/]+)$/, (m) => `Intervention n° ${m[1]}`],
  [/^\/maternite\/dossier\/([^/]+)$/, () => 'Dossier de maternité'],
  [/^\/qualite\/incident\/([^/]+)$/, (m) => `Incident ${m[1]}`],
];

/** Détails ouverts par un paramètre d'adresse (tiroirs) : écran, paramètre → nom. */
const QUERY_DETAILS: Array<{ path: string; param: string; name: (value: string) => string }> = [
  { path: '/caisse/jour', param: 'facture', name: (v) => `Facture ${v}` },
  { path: '/laboratoire/suivi', param: 'demande', name: (v) => `Demande ${v}` },
  { path: '/urgences/tableau', param: 'arrivee', name: () => 'Nouvelle arrivée' },
];

/** Titre de l'onglet du navigateur, quand aucun écran ne se reconnaît. */
export const APP_TITLE = 'Polyclinique Hèrè de Kati';

/** Décrit une adresse. `items` = le menu (défaut : tout `NAV_ITEMS`) ; `drill` se pose ensuite, par `advanceTrail`. */
export function describePlace(url: string, items: readonly NavItem[] = NAV_ITEMS): Place {
  const parsed = new URL(url, 'http://local');
  const path = pathOnly(parsed.pathname);
  const entry = activeItem(path, items);
  let detail: string | null = null;
  let key = path;
  for (const [re, name] of DETAILS) {
    const m = re.exec(decodeURI(path));
    if (m) { detail = name(m); break; }
  }
  for (const q of QUERY_DETAILS) {
    const value = parsed.searchParams.get(q.param);
    if (path === q.path && value) { detail = q.name(value === '1' ? '' : value); key = `${path}?${q.param}=${value}`; break; }
  }
  const from = FROM_ORIGINS[parsed.searchParams.get('from') ?? ''];
  const parent = detail && entry ? (from ?? { url: entry.path, label: entry.label }) : null;
  return {
    key,
    url: parsed.pathname + parsed.search,
    label: detail ?? entry?.label ?? 'Écran',
    detail,
    entry,
    deep: detail !== null,
    drill: false,
    parent,
  };
}

/** Plus d'endroits que cela dans la pile et on oublie les plus anciens. */
export const TRAIL_MAX = 12;

/**
 * Pile de ce que la personne a traversé (le dernier = où elle est). Règles :
 * - `root` : on repart de zéro (menu, saut rapide vers un écran).
 * - `peer` : on remplace l'endroit courant (onglets d'une même famille, vues d'un patient : ce ne sont pas des étapes).
 * - `push` : on empile ; revenir sur un endroit déjà dans la pile (ou changer seulement ses paramètres) le retrouve au lieu de le doubler.
 * - `resume` : retour voulu (bouton « Retour à… », « Reprendre ») : on dépile jusqu'à l'endroit, sinon on repart de lui.
 * - `pop` : Précédent/Suivant du navigateur : idem, mais un endroit inconnu repart de zéro (on ne peut pas deviner d'où l'on vient).
 */
export function advanceTrail(stack: readonly Place[], next: Place, way: Way): Place[] {
  const at = stack.findIndex((p) => p.key === next.key);
  const top = stack[stack.length - 1];
  const cap = (s: Place[]): Place[] => s.slice(-TRAIL_MAX);
  if (!top || way === 'root') return [{ ...next, drill: false }];
  if (way === 'resume' || way === 'pop') {
    return at >= 0 ? [...stack.slice(0, at), { ...next, drill: stack[at].drill }] : [{ ...next, drill: false }];
  }
  if (top.key === next.key) return [...stack.slice(0, -1), { ...next, drill: top.drill }];
  if (at >= 0) return [...stack.slice(0, at), { ...next, drill: stack[at].drill }];
  if (way === 'peer') return cap([...stack.slice(0, -1), { ...next, drill: top.drill }]);
  return cap([...stack, { ...next, drill: true }]);
}

/** « Reprendre » : endroits récents, du plus récent au plus ancien, sans doublon (le même endroit n'y figure qu'une fois, avec sa dernière adresse). */
export const RECENT_MAX = 8;
export function rememberRecent(recent: readonly Place[], place: Place): Place[] {
  if (!place.entry || place.entry.group === 'top' || place.entry.group === 'footer') return [...recent];
  return [place, ...recent.filter((p) => p.key !== place.key)].slice(0, RECENT_MAX);
}

/** Où mène « Retour » : l'endroit d'où l'on vient dans cette session, sinon l'écran dont on dépend. `canOpen` dit si la personne peut ouvrir une adresse. */
export function backTarget(stack: readonly Place[], canOpen: (path: string) => boolean): { url: string; label: string; remembered: boolean } | null {
  const place = stack[stack.length - 1];
  if (!place) return null;
  const origin = stack.length >= 2 ? stack[stack.length - 2] : null;
  if (origin) return { url: origin.url, label: origin.label, remembered: true };
  if (!place.parent) return null;
  return canOpen(pathOnly(place.parent.url)) ? { ...place.parent, remembered: false } : { url: '/', label: 'Accueil', remembered: false };
}

/** Un morceau du fil d'Ariane : domaine (texte), écran (lien) puis détail (endroit actuel). */
export interface Crumb {
  label: string;
  url: string | null;
  current: boolean;
}

export function crumbsOf(place: Place, canOpen: (path: string) => boolean): Crumb[] {
  const out: Crumb[] = [];
  const entry = place.entry;
  if (entry && entry.group !== 'top' && entry.group !== 'footer') out.push({ label: GROUP_LABEL[entry.group], url: null, current: false });
  if (entry && entry.group !== 'top') {
    out.push(place.detail
      ? { label: entry.label, url: canOpen(entry.path) ? entry.path : null, current: false }
      : { label: entry.label, url: null, current: true });
  }
  if (place.detail) out.push({ label: place.detail, url: null, current: true });
  return out;
}

/** La barre de repérage ne s'affiche que quand elle apporte quelque chose : une page de détail, ou un écran atteint depuis un autre. */
export function showsBar(place: Place | null): boolean {
  return !!place && !!place.entry && place.entry.group !== 'top' && (place.deep || place.drill);
}

/** Titre de l'onglet du navigateur : le plus précis d'abord (les onglets sont tronqués), jamais un nom de patient. */
export function titleOf(place: Place | null): string {
  if (!place || !place.entry) return APP_TITLE;
  return `${place.label} · Polyclinique Hèrè`;
}
