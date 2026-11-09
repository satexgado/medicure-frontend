import { dayShort, localToday } from '../../../core/utils/time.util';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAYS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

function parts(date: string): { y: number; m: number; d: number; dow: number } {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay() };
}

/** « Vendredi 30 octobre » ; « Aujourd'hui » pour le jour même. */
export function portalDayLong(date: string): string {
  if (date === localToday()) return "Aujourd'hui";
  const p = parts(date);
  return `${DAYS[p.dow]} ${p.d} ${MONTHS[p.m - 1]}`;
}

/** « Ven 30/10 » ; « Aujourd'hui » pour le jour même ; année ajoutée pour un autre millésime. */
export function portalDayShort(date: string): string {
  if (date === localToday()) return "Aujourd'hui";
  return date.slice(0, 4) === localToday().slice(0, 4) ? dayShort(date) : `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

/** « JJ/MM/AAAA » saisi par le patient → « AAAA-MM-JJ » ; chaîne vide si la date n'existe pas. */
export function parseFrenchDate(raw: string): string {
  const m = raw.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return '';
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
}
