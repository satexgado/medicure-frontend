/**
 * Les « tableaux » de Medicure sont des familles de lignes en grille (aucun <table>). Pour qu'elles se replient en cartes sous 768 px
 * (voir `styles/_grid.scss`), chaque cellule doit connaître son libellé de colonne : ce module le lui donne.
 *
 * Fonctionnement : pour tout `.panel--flush` qui contient une ligne d'entête (enfant direct dont une classe finit par `--head`),
 * l'entête reçoit `dg-head`, le conteneur `dg`, chaque ligne de même largeur `dg-row`, et chaque cellule `data-label`
 * (texte de la cellule d'entête correspondante). Les matrices de droits (`role="grid"`) et les documents papier restent à part.
 * Un `MutationObserver` relance le traitement quand les signaux ajoutent ou retirent des lignes.
 */
const HEAD = /(^|\s)[\w-]*--head(\s|$)/;

/** Traite un conteneur ; renvoie vrai s'il a une entête. */
export function labelGrid(container: Element): boolean {
  const children = Array.from(container.children);
  const head = children.find((c) => HEAD.test(c.className?.toString() ?? ''));
  if (!head || head.children.length < 2) return false;
  const labels = Array.from(head.children).map((c) => (c.textContent ?? '').trim());
  container.classList.add('dg');
  head.classList.add('dg-head');
  for (const row of children) {
    if (row === head || row.children.length !== labels.length) continue;
    row.classList.add('dg-row');
    labels.forEach((label, i) => {
      const cell = row.children[i];
      if (label) cell.setAttribute('data-label', label);
      else cell.removeAttribute('data-label');
    });
  }
  return true;
}

/** Parcourt tous les conteneurs concernés de la page. */
export function labelAllGrids(root: ParentNode = document): void {
  root.querySelectorAll('.panel--flush:not([role="grid"])').forEach((el) => labelGrid(el));
}

/** À appeler une fois au démarrage : suit les changements du DOM (rafale regroupée sur 30 ms). */
export function initGridLabels(): void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
  let scheduled = false;
  const run = () => {
    scheduled = false;
    labelAllGrids();
  };
  new MutationObserver(() => {
    if (!scheduled) {
      scheduled = true;
      setTimeout(run, 30); // pas requestAnimationFrame : il s'arrête quand l'onglet est caché
    }
  }).observe(document.body, { childList: true, subtree: true });
  run();
}
