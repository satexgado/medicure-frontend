import { formatDate, parseFrDate } from './date.util';

describe('date.util', () => {
  it('formate une date ISO en JJ/MM/AAAA', () => {
    expect(formatDate('2026-10-29')).toBe('29/10/2026');
    expect(formatDate(null)).toBe('—');
  });

  it('analyse une saisie JJ/MM/AAAA et refuse les dates impossibles', () => {
    expect(parseFrDate('08/08/1985')).toBe('1985-08-08');
    expect(parseFrDate('8/3/1992')).toBe('1992-03-08');
    expect(parseFrDate('31/02/2020')).toBeNull();
    expect(parseFrDate('1985-08-08')).toBeNull();
    expect(parseFrDate('')).toBeNull();
  });
});
