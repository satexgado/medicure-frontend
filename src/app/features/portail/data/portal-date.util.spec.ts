import { localToday } from '../../../core/utils/time.util';
import { sexLabel } from '../../patients/data/sexe.util';
import { parseFrenchDate, portalDayLong, portalDayShort } from './portal-date.util';

describe('portal-date.util', () => {
  it('lit une date saisie JJ/MM/AAAA et refuse les dates qui n\'existent pas', () => {
    expect(parseFrenchDate('12/05/1990')).toBe('1990-05-12');
    expect(parseFrenchDate('1-2-2020')).toBe('2020-02-01');
    expect(parseFrenchDate('31/02/2020')).toBe('');
    expect(parseFrenchDate('12/05/90')).toBe('');
    expect(parseFrenchDate('')).toBe('');
  });

  it('écrit le jour en toutes lettres et en abrégé (dates fixes, indépendantes de la date du jour)', () => {
    expect(portalDayLong('2030-03-04')).toBe('Lundi 4 mars');
    expect(portalDayLong('2030-12-25')).toBe('Mercredi 25 décembre');
    expect(portalDayShort('2030-03-04')).toBe('04/03/2030');
  });

  it('dit « Aujourd\'hui » pour le jour même', () => {
    expect(portalDayLong(localToday())).toBe("Aujourd'hui");
    expect(portalDayShort(localToday())).toBe("Aujourd'hui");
  });
});

describe('sexLabel', () => {
  it('nomme un sexe non renseigné (dossier ouvert depuis le portail)', () => {
    expect([sexLabel('F'), sexLabel('M'), sexLabel(null)]).toEqual(['Femme', 'Homme', 'Non renseigné']);
  });
});
