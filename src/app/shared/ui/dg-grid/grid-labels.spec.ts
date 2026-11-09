import { labelAllGrids, labelGrid } from './grid-labels';

function panel(html: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'panel panel--flush';
  el.innerHTML = html;
  document.body.appendChild(el);
  return el;
}

describe('grid-labels', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('donne à chaque cellule le libellé de sa colonne et marque entête et lignes', () => {
    const el = panel(`
      <div class="x-row x-row--head"><span>Patient</span><span>Montant</span><span></span></div>
      <div class="x-row"><b>KONÉ</b><i>3 000</i><u><button>Payer</button></u></div>`);
    expect(labelGrid(el)).toBe(true);
    expect(el.classList.contains('dg')).toBe(true);
    expect(el.children[0].classList.contains('dg-head')).toBe(true);
    const row = el.children[1];
    expect(row.classList.contains('dg-row')).toBe(true);
    expect(row.children[0].getAttribute('data-label')).toBe('Patient');
    expect(row.children[1].getAttribute('data-label')).toBe('Montant');
    expect(row.children[2].hasAttribute('data-label')).toBe(false); // colonne d'actions sans titre
  });

  it('ignore une ligne qui n’a pas le même nombre de cellules et un conteneur sans entête', () => {
    const el = panel(`
      <div class="x--head"><span>A</span><span>B</span></div>
      <div><span>1</span></div>
      <div><span>1</span><span>2</span></div>`);
    labelGrid(el);
    expect(el.children[1].classList.contains('dg-row')).toBe(false);
    expect(el.children[2].classList.contains('dg-row')).toBe(true);
    const plain = panel('<div><span>1</span><span>2</span></div>');
    expect(labelGrid(plain)).toBe(false);
    expect(plain.classList.contains('dg')).toBe(false);
  });

  it('traite les nouvelles lignes au passage suivant et laisse les matrices de droits (role="grid") tranquilles', () => {
    const el = panel('<div class="x--head"><span>A</span><span>B</span></div>');
    const matrix = panel('<div class="m--head"><span>A</span><span>B</span></div>');
    matrix.setAttribute('role', 'grid');
    labelAllGrids();
    expect(el.classList.contains('dg')).toBe(true);
    expect(matrix.classList.contains('dg')).toBe(false);
    el.insertAdjacentHTML('beforeend', '<div><span>1</span><span>2</span></div>');
    labelAllGrids();
    expect(el.children[1].children[1].getAttribute('data-label')).toBe('B');
  });
});
