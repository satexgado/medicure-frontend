import { formatNumber, formatValue, trendOf } from './situation.util';

const fig = (over: Partial<Parameters<typeof trendOf>[0]>) => ({ value: 10, previous: 8, unit: null, better: null, compare: 'hier à la même heure', ...over }) as Parameters<typeof trendOf>[0];

describe('situation.util', () => {
  it('écrit les nombres avec des espaces insécables et l’unité collée', () => {
    expect(formatNumber(4552078)).toBe('4 552 078');
    expect(formatValue(4552078, 'FCFA')).toBe('4 552 078 FCFA');
    expect(formatValue(67, '%')).toBe('67 %');
    expect(formatValue(12, null)).toBe('12');
  });

  it('pas de tendance sans comparaison (un état, pas un flux)', () => {
    expect(trendOf(fig({ previous: null }))).toBeNull();
  });

  it('un compte : écart absolu signé, et la référence écrite', () => {
    const t = trendOf(fig({ value: 5, previous: 9 }))!;
    expect(t.text).toBe('−4');
    expect(t.dir).toBe('down');
    expect(t.reference).toContain('hier à la même heure');
    expect(t.reference).toContain('9');
    expect(trendOf(fig({ value: 10, previous: 8 }))!.text).toBe('+2');
  });

  it('des francs : variation en pourcent ; si la veille est à zéro, écart en francs', () => {
    expect(trendOf(fig({ unit: 'FCFA', value: 125000, previous: 100000 }))!.text).toBe('+25 %');
    expect(trendOf(fig({ unit: 'FCFA', value: 5000, previous: 0 }))!.text).toBe('+5 000');
  });

  it('un pourcentage : écart en points', () => {
    expect(trendOf(fig({ unit: '%', value: 70, previous: 67 }))!.text).toBe('+3 pts');
  });

  it('égalité : « = », neutre', () => {
    const t = trendOf(fig({ value: 3, previous: 3, better: 'up' }))!;
    expect(t.text).toBe('=');
    expect(t.dir).toBe('flat');
    expect(t.mood).toBe('neutral');
  });

  it('la couleur suit ce qui est « mieux » : encaisser plus est bon, plus d’impayés est mauvais, un compte neutre reste neutre', () => {
    expect(trendOf(fig({ value: 9, previous: 5, better: 'up' }))!.mood).toBe('good');
    expect(trendOf(fig({ value: 2, previous: 5, better: 'up' }))!.mood).toBe('bad');
    expect(trendOf(fig({ value: 9, previous: 5, better: 'down' }))!.mood).toBe('bad');
    expect(trendOf(fig({ value: 2, previous: 5, better: 'down' }))!.mood).toBe('good');
    expect(trendOf(fig({ value: 9, previous: 5, better: null }))!.mood).toBe('neutral');
  });
});
