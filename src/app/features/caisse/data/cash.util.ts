/** « 12500 » → « 12 500 FCFA ». */
export function fcfa(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

/** Âge d'une dette en jours depuis une date « jj/mm/aaaa » (0 si illisible ou dans le futur). */
export function daysSince(dmy: string, now: Date = new Date()): number {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dmy);
  if (!m) return 0;
  const then = Date.UTC(+m[3], +m[2] - 1, +m[1]);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((today - then) / 86_400_000));
}

/** Entier lu dans un champ de saisie (espaces et lettres ignorés). */
export function toAmount(raw: string): number {
  return parseInt(raw.replace(/\D/g, ''), 10) || 0;
}

/** « + 500 FCFA », « − 500 FCFA », « 0 FCFA ». */
export function signed(n: number): string {
  return `${n > 0 ? '+ ' : n < 0 ? '− ' : ''}${fcfa(Math.abs(n))}`;
}
