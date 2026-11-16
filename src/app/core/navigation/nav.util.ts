import { MAX_PRINCIPAL, NavGroup, NavItem, OTHERS_GROUP, isPinnable } from './nav.config';

/** Adresse sans paramètres, fragment ni barre finale. */
export function pathOnly(url: string): string {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
  return path === '' ? '/' : path;
}

/**
 * Entrée du menu qui correspond à l'adresse : la plus précise gagne (le plus long préfixe, par segments entiers).
 * Une page de détail (`/patients/MED-000001`) rattache donc la bonne entrée, jamais plusieurs.
 */
export function activeItem(url: string, items: readonly NavItem[]): NavItem | null {
  const path = pathOnly(url);
  let best: NavItem | null = null;
  let bestLength = -1;
  for (const item of items) {
    for (const prefix of [item.path, ...(item.match ?? [])]) {
      const hit = prefix === '/' ? path === '/' : path === prefix || path.startsWith(prefix + '/');
      if (hit && prefix.length > bestLength) {
        best = item;
        bestLength = prefix.length;
      }
    }
  }
  return best;
}

/**
 * Les entrées du bloc « Principal » : d'abord les écrans épinglés (dans l'ordre d'épinglage, s'ils sont encore visibles, même hors
 * quotidien : c'est un choix de la personne), puis les écrans du QUOTIDIEN par rang, jusqu'à 4 au total (au-delà de 4 épinglés, seulement eux).
 * `visible` = tout ce que la personne peut voir ; `daily` = ce où elle peut agir (par défaut, la même liste).
 * `affinity` (facultative) = combien la personne détient de droits dans le module de l'écran : à rang égal d'importance, son métier passe
 * devant (une sage-femme a quatre droits sur la maternité, un seul sur l'imagerie). Sans elle, seul le rang compte.
 */
export function principalItems(daily: readonly NavItem[], pins: readonly string[] = [], visible: readonly NavItem[] = daily, affinity?: (item: NavItem) => number): NavItem[] {
  const pinnable = visible.filter(isPinnable);
  const pinned = pins.map((path) => pinnable.find((i) => i.path === path)).filter((i): i is NavItem => !!i);
  const defaults = daily.filter(isPinnable)
    .filter((i) => i.primary !== undefined && !pins.includes(i.path))
    .sort((a, b) => (affinity ? affinity(b) - affinity(a) : 0) || (a.primary ?? 0) - (b.primary ?? 0));
  return [...pinned, ...defaults].slice(0, Math.max(MAX_PRINCIPAL, pinned.length));
}

export interface NavSection {
  group: NavGroup;
  items: NavItem[];
}

/**
 * Sections du menu : une par domaine ayant au moins une entrée du quotidien hors « Principal » (affichée une seule fois),
 * puis « Autres écrans » (les écrans visibles où la personne ne peut pas agir), en dernier.
 */
export function buildSections(groups: readonly NavGroup[], daily: readonly NavItem[], principal: readonly NavItem[], others: readonly NavItem[] = []): NavSection[] {
  const inPrincipal = new Set(principal.map((i) => i.path));
  const sections = groups
    .map((group) => ({ group, items: daily.filter((i) => i.group === group.id && !inPrincipal.has(i.path)) }))
    .filter((s) => s.items.length > 0);
  const rest = others.filter((i) => !inPrincipal.has(i.path));
  return rest.length ? [...sections, { group: OTHERS_GROUP, items: rest }] : sections;
}

/** Groupes qui ne comptent pas pour savoir si la personne a un « quotidien » : accueil, aide, libre-service. */
const FIXED_GROUPS = new Set(['top', 'footer', 'espace']);

/**
 * Sépare ce que la personne voit entre son quotidien (elle peut y AGIR) et le reste. Une personne qui ne peut agir nulle part
 * (profil purement consultatif) garde tout dans son quotidien : son menu ne se replie jamais entièrement.
 */
export function splitDaily(visible: readonly NavItem[], canAct: (item: NavItem) => boolean): { daily: NavItem[]; others: NavItem[] } {
  const fixed = (i: NavItem): boolean => FIXED_GROUPS.has(i.group) || !!i.ambient;
  const daily = visible.filter((i) => fixed(i) || canAct(i));
  if (!daily.some((i) => !fixed(i))) return { daily: [...visible], others: [] };
  const inDaily = new Set(daily);
  return { daily, others: visible.filter((i) => !inDaily.has(i)) };
}

/** Pastille : au plus « 99+ ». */
export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** Minuscules sans accents, pour comparer une saisie à un libellé. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
