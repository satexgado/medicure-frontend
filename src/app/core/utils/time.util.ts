const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DAYS_LONG = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

/** Date locale du navigateur au format AAAA-MM-JJ (le serveur reste la référence pour « maintenant »). */
export function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Les dates sont manipulées à midi UTC : aucun décalage de fuseau possible sur le jour calendaire. */
function utc(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function iso(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(date: string, n: number): string {
  const d = utc(date);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
}

/** 1 = lundi … 7 = dimanche. */
export function isoWeekday(date: string): number {
  return utc(date).getUTCDay() || 7;
}

export function weekStart(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** 'Lun 26/10'. */
export function dayShort(date: string): string {
  const d = utc(date);
  return `${DAYS_SHORT[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** 'Jeudi 29/10/2026'. */
export function dayLong(date: string): string {
  const d = utc(date);
  return `${DAYS_LONG[d.getUTCDay()]} ${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
}

/** 'HH:MM' → minutes depuis minuit. */
export function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(total: number): string {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * UNE seule façon d'écrire une durée dans toute l'application : « 12 min », « 1 h 05 », « 3 j 4 h ».
 * Au-delà de 24 h c'est un passage oublié, pas une attente : on parle en jours.
 */
export function durationText(min: number): string {
  if (min < 60) return `${min} min`;
  if (min < 1440) return `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
  return `${Math.floor(min / 1440)} j ${Math.floor((min % 1440) / 60)} h`;
}
