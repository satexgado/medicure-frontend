import { HttpErrorResponse } from '@angular/common/http';

/** Motif lisible d'un refus du serveur : champ invalide, sinon message de la règle de gestion, sinon texte par défaut. */
export function errorText(e: unknown, fallback = "L'opération a été refusée."): string {
  const err = e as HttpErrorResponse;
  // Aucune réponse du serveur : hors ligne ou serveur injoignable. Rien n'est perdu côté serveur ; l'action se refait au retour de la connexion.
  if (err?.status === 0) return 'Hors ligne ou serveur injoignable : cette action demande une connexion. Réessayez dès son retour.';
  const first = err?.error?.errors ? Object.values(err.error.errors as Record<string, string[]>)[0]?.[0] : null;
  return first ?? err?.error?.message ?? fallback;
}
