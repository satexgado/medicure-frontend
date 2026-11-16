import { durationText } from '../../../core/utils/time.util';
import { CallBack } from '../data/agenda.model';

/** Lien `tel:` d'un numéro saisi à la main (« 66 74 30 19 », « +223 66 74 30 19 ») : chiffres et « + » de tête seulement. Null sans numéro exploitable. */
export function telHref(phone: string | null | undefined): string | null {
  const digits = (phone ?? '').replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return digits.replace('+', '').length >= 6 ? `tel:${digits}` : null;
}

/**
 * Quand a lieu le rendez-vous dont on parle, dit comme on le dirait au téléphone : « Aujourd'hui 14:30 », « Demain 09:00 », « Lun 02/11 10:00 »,
 * et « dans 2 h 05 » tant que c'est dans la journée (le serveur fournit `in_minutes` : l'horloge du poste n'est jamais la référence).
 */
export function appointmentWhen(a: NonNullable<CallBack['appointment']>, today: string, tomorrow: string, dayShort: (d: string) => string): { label: string; in: string | null } {
  const day = a.date === today ? "Aujourd'hui" : a.date === tomorrow ? 'Demain' : dayShort(a.date);

  return { label: `${day} ${a.time}`, in: a.in_minutes >= 0 && a.in_minutes < 1440 ? `dans ${durationText(a.in_minutes)}` : null };
}

/** Quelles lignes proposer, dans quel ordre : celles passées (« Passer ») descendent en fin de file, sans disparaître. */
export function orderQueue(rows: CallBack[], skipped: ReadonlySet<number>): CallBack[] {
  return [...rows.filter((r) => !skipped.has(r.id)), ...rows.filter((r) => skipped.has(r.id))];
}

/** Issues d'un essai : la touche de raccourci d'une issue est son rang (1, 2, 3). */
export function outcomeByKey(keys: readonly string[], pressed: string): string | null {
  const i = Number(pressed) - 1;

  return Number.isInteger(i) && i >= 0 && i < keys.length ? keys[i] : null;
}
