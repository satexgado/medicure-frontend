import { agoText, careWhen, whenText } from './releve.util';

describe('releve.util', () => {
  const now = new Date(2026, 10, 2, 10, 0, 0);

  it('whenText : l’heure aujourd’hui, « hier », puis la date', () => {
    expect(whenText(new Date(2026, 10, 2, 7, 5).toISOString(), now)).toBe('07:05');
    expect(whenText(new Date(2026, 10, 1, 22, 40).toISOString(), now)).toBe('hier 22:40');
    expect(whenText(new Date(2026, 9, 28, 9, 0).toISOString(), now)).toBe('28/10 09:00');
    expect(whenText(null, now)).toBe('');
    expect(whenText('pas une date', now)).toBe('');
  });

  it('agoText : jamais négatif, durée lisible', () => {
    expect(agoText(new Date(2026, 10, 2, 9, 55).toISOString(), now)).toBe('il y a 5 min');
    expect(agoText(new Date(2026, 10, 2, 10, 30).toISOString(), now)).toBe('à l’instant');
    expect(agoText(undefined, now)).toBe('');
  });

  it('careWhen : l’heure le jour même, « hier » la veille', () => {
    expect(careWhen({ time: '04:00', day: '2026-11-02' }, '2026-11-02')).toBe('04:00');
    expect(careWhen({ time: '04:00', day: '2026-11-01' }, '2026-11-02')).toBe('hier 04:00');
    expect(careWhen({ time: '04:00', day: '2026-10-30' }, '2026-11-02')).toBe('30/10 04:00');
  });
});
