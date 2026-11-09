import { addDays, dayLong, dayShort, fromMinutes, isoWeekday, toMinutes, weekStart } from './time.util';

describe('time.util', () => {
  it('calcule le jour de semaine ISO et le lundi de la semaine', () => {
    expect(isoWeekday('2026-10-29')).toBe(4); // jeudi
    expect(isoWeekday('2026-11-01')).toBe(7); // dimanche
    expect(weekStart('2026-10-29')).toBe('2026-10-26');
    expect(weekStart('2026-11-01')).toBe('2026-10-26');
  });

  it('ajoute des jours en traversant les mois et années', () => {
    expect(addDays('2026-10-30', 3)).toBe('2026-11-02');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('formate les jours en français', () => {
    expect(dayShort('2026-10-26')).toBe('Lun 26/10');
    expect(dayLong('2026-10-29')).toBe('Jeudi 29/10/2026');
  });

  it('convertit heures et minutes', () => {
    expect(toMinutes('09:15')).toBe(555);
    expect(fromMinutes(555)).toBe('09:15');
    expect(fromMinutes(480)).toBe('08:00');
  });
});
