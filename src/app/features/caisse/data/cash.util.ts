/** « 12500 » → « 12 500 FCFA ». */
export function fcfa(n: number): string {
  return `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

/** Entier lu dans un champ de saisie (espaces et lettres ignorés). */
export function toAmount(raw: string): number {
  return parseInt(raw.replace(/\D/g, ''), 10) || 0;
}

/** « + 500 FCFA », « − 500 FCFA », « 0 FCFA ». */
export function signed(n: number): string {
  return `${n > 0 ? '+ ' : n < 0 ? '− ' : ''}${fcfa(Math.abs(n))}`;
}
