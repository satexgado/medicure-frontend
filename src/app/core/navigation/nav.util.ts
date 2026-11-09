import { MAX_PRINCIPAL, NavGroup, NavItem, isPinnable } from './nav.config';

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
 * Les entrées du bloc « Principal » : d'abord les écrans épinglés (dans l'ordre d'épinglage, s'ils sont encore visibles),
 * puis les écrans par défaut de la personne par rang, jusqu'à 4 au total (au-delà de 4 épinglés, seulement eux).
 */
export function principalItems(visible: readonly NavItem[], pins: readonly string[] = []): NavItem[] {
  const eligible = visible.filter(isPinnable);
  const pinned = pins.map((path) => eligible.find((i) => i.path === path)).filter((i): i is NavItem => !!i);
  const defaults = eligible
    .filter((i) => i.primary !== undefined && !pins.includes(i.path))
    .sort((a, b) => (a.primary ?? 0) - (b.primary ?? 0));
  return [...pinned, ...defaults].slice(0, Math.max(MAX_PRINCIPAL, pinned.length));
}

export interface NavSection {
  group: NavGroup;
  items: NavItem[];
}

/** Sections du menu : une par domaine ayant au moins une entrée visible hors « Principal » (affichée une seule fois). */
export function buildSections(groups: readonly NavGroup[], visible: readonly NavItem[], principal: readonly NavItem[]): NavSection[] {
  const inPrincipal = new Set(principal.map((i) => i.path));
  return groups
    .map((group) => ({ group, items: visible.filter((i) => i.group === group.id && !inPrincipal.has(i.path)) }))
    .filter((s) => s.items.length > 0);
}

/** Pastille : au plus « 99+ ». */
export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}

/** Minuscules sans accents, pour comparer une saisie à un libellé. */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}
