import { durationText } from '../../core/utils/time.util';

/** « 22:40 » aujourd'hui, « hier 22:40 », sinon « 12/11 22:40 » (heure locale du navigateur ; le serveur reste la référence de la fenêtre). */
export function whenText(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => Math.floor(new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() / 86_400_000);
  const diff = day(now) - day(d);
  if (diff === 0) return hm;
  if (diff === 1) return `hier ${hm}`;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${hm}`;
}

/** « il y a 3 h 05 » (jamais négatif). */
export function agoText(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const minutes = Math.max(0, Math.round((now.getTime() - d.getTime()) / 60_000));
  return minutes < 1 ? 'à l’instant' : `il y a ${durationText(minutes)}`;
}

/** Heure d'un soin : « 04:00 » le jour même, « hier 04:00 » sinon (le serveur donne l'heure et le jour du soin). */
export function careWhen(line: { time: string; day: string }, today: string): string {
  if (line.day === today) return line.time;
  const y = new Date(`${today}T12:00:00`);
  y.setDate(y.getDate() - 1);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, '0')}-${String(y.getDate()).padStart(2, '0')}`;
  return line.day === yesterday ? `hier ${line.time}` : `${line.day.slice(8, 10)}/${line.day.slice(5, 7)} ${line.time}`;
}
