import { Kpi, kpiDelta, kpiValue, sep } from './direction.model';

const kpi = (over: Partial<Kpi>): Kpi => ({ key: 'patients', label: 'x', value: 0, unit: null, delta: null, delta_kind: 'percent', definition: '', ...over });

describe('Indicateurs de direction (affichage)', () => {
  it('sépare les milliers par un espace', () => {
    expect(sep(1845000)).toBe('1 845 000');
    expect(sep(86)).toBe('86');
  });

  it('formate chaque type de valeur et affiche « — » quand il n’y a rien à montrer', () => {
    expect(kpiValue(kpi({ value: 86 }))).toBe('86');
    expect(kpiValue(kpi({ value: { done: 52, cancelled: 4, absent: 6 } }))).toBe('52 / 4 / 6');
    expect(kpiValue(kpi({ value: 24, unit: 'min' }))).toBe('24 min');
    expect(kpiValue(kpi({ value: 68, unit: '%' }))).toBe('68 %');
    expect(kpiValue(kpi({ value: 1845000, unit: 'FCFA' }))).toBe('1 845 000 F');
    expect(kpiValue(kpi({ value: null }))).toBe('—');
  });

  it('une variation positive est bonne, négative mauvaise, absente neutre', () => {
    expect(kpiDelta(kpi({ value: 10, delta: 6 }), 'all')).toEqual({ text: '+6 % vs période précédente', tone: 'good' });
    expect(kpiDelta(kpi({ value: 10, delta: -3 }), 'all')).toEqual({ text: '-3 % vs période précédente', tone: 'bad' });
    expect(kpiDelta(kpi({ value: 10, delta: null }), 'all').tone).toBe('muted');
  });

  it('l’objectif d’attente passe en alerte au-delà, le reste dû affiche les factures', () => {
    expect(kpiDelta(kpi({ value: 24, unit: 'min', delta: 20, delta_kind: 'goal' }), 'all')).toEqual({ text: 'Objectif ≤ 20 min', tone: 'warn' });
    expect(kpiDelta(kpi({ value: 15, unit: 'min', delta: 20, delta_kind: 'goal' }), 'all').tone).toBe('good');
    expect(kpiDelta(kpi({ value: 312000, unit: 'FCFA', delta: 17, delta_kind: 'invoices' }), 'all').text).toBe('17 factures');
    expect(kpiDelta(kpi({ value: 5, delta: 1, delta_kind: 'invoices' }), 'all').text).toBe('1 facture');
  });

  it('un indicateur sans valeur dit pourquoi : pas de mesure, ou non ventilé par service', () => {
    expect(kpiDelta(kpi({ value: null }), 'all').text).toBe('Pas encore de mesure');
    expect(kpiDelta(kpi({ value: null }), 'ped').text).toBe('Non ventilé par service');
  });
});
