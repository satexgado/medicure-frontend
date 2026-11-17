import { SituationFigure } from './situation.service';

const NBSP = ' ';

/** Le nombre seul, avec des espaces insécables entre les milliers (« 4 552 078 »). */
export function formatNumber(value: number): string {
  return Math.round(value).toLocaleString('fr-FR').replace(/[  ]/g, NBSP);
}

/** « 4 552 078 FCFA », « 67 % », « 12 » : le nombre avec l'unité collée. */
export function formatValue(value: number, unit: SituationFigure['unit']): string {
  return unit ? `${formatNumber(value)}${NBSP}${unit}` : formatNumber(value);
}

export interface Trend {
  /** « +4 », « −3 », « +12 % », « +3 pts », « = ». */
  text: string;
  dir: 'up' | 'down' | 'flat';
  /** Bonne ou mauvaise nouvelle selon `better` du chiffre ; neutre quand la hausse n'est ni l'un ni l'autre. */
  mood: 'good' | 'bad' | 'neutral';
  /** « hier à la même heure : 8 » (lu par les lecteurs d'écran et affiché sous le chiffre). */
  reference: string;
}

const signed = (n: number): string => `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('fr-FR').replace(/[  ]/g, NBSP)}`;

/** Tendance d'un chiffre par rapport à sa comparaison ; null s'il n'en a pas. */
export function trendOf(f: Pick<SituationFigure, 'value' | 'previous' | 'unit' | 'better' | 'compare'>): Trend | null {
  if (f.previous === null || f.previous === undefined) return null;
  const delta = f.value - f.previous;
  const dir: Trend['dir'] = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  let text: string;
  if (delta === 0) text = '=';
  else if (f.unit === '%') text = `${signed(delta)}${NBSP}pts`;
  else if (f.unit === 'FCFA' && f.previous > 0) text = `${signed(Math.round((delta / f.previous) * 100))}${NBSP}%`;
  else text = signed(delta);
  const mood: Trend['mood'] = !f.better || dir === 'flat' ? 'neutral' : (f.better === 'up') === (dir === 'up') ? 'good' : 'bad';
  return { text, dir, mood, reference: `${f.compare ?? 'avant'}${NBSP}: ${formatValue(f.previous, f.unit)}` };
}
