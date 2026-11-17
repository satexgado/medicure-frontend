import { HOME_BLOCKS, HomeBlockKey, UserPrefs } from './preferences.service';

export interface HomeBlock {
  key: HomeBlockKey;
  hidden: boolean;
}

/** Libellés des blocs de l'accueil dans la barre de personnalisation. */
export const HOME_BLOCK_LABEL: Record<HomeBlockKey, string> = {
  post: 'À votre poste',
  todo: 'À traiter maintenant',
  situation: 'Ma situation',
  screens: 'Vos écrans',
};

/**
 * Disposition de l'accueil : l'ordre choisi (les blocs jamais ordonnés suivent dans l'ordre par défaut), limité aux blocs que ce profil
 * a vraiment (`available` : un profil sans file « Suivant » n'a pas « À votre poste »), chacun marqué masqué ou non.
 */
export function homeLayout(home: UserPrefs['home'], available: readonly HomeBlockKey[]): HomeBlock[] {
  const known = new Set<HomeBlockKey>(HOME_BLOCKS);
  const saved = (home?.order ?? []).filter((k) => known.has(k));
  const order = [...saved, ...HOME_BLOCKS.filter((k) => !saved.includes(k))];
  const hidden = new Set(home?.hidden ?? []);
  return order.filter((k) => available.includes(k)).map((key) => ({ key, hidden: hidden.has(key) }));
}

/** Nouvel ordre après avoir décalé un bloc d'un rang parmi les blocs présents ; null si le bloc est déjà au bord. */
export function moveBlock(layout: readonly HomeBlock[], key: HomeBlockKey, delta: -1 | 1): HomeBlockKey[] | null {
  const keys = layout.map((b) => b.key);
  const from = keys.indexOf(key);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= keys.length) return null;
  [keys[from], keys[to]] = [keys[to], keys[from]];
  return keys;
}
