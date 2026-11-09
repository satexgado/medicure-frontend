/** Points d'une mini-courbe SVG de 96 × 32 (marges de 4) : valeurs normalisées entre le minimum et le maximum de la série. */
export function sparkline(values: number[]): string {
  if (values.length === 0) return '';
  if (values.length === 1) return '4,16 92,16';
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  return values
    .map((v, i) => `${(4 + (i * 88) / (values.length - 1)).toFixed(1)},${(28 - ((v - min) / range) * 24).toFixed(1)}`)
    .join(' ');
}
