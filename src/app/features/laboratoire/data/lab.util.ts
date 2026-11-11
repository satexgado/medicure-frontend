export { errorText } from '../../../core/utils/http-error.util';

/** Étape du tiroir de demande où se poursuit une demande, selon son rang dans le circuit. */
export function stepFor(stage: number): string {
  return stage <= 1 ? 'prelevement' : stage <= 3 ? 'saisie' : stage === 4 ? 'validation' : 'compte-rendu';
}

/** Ancre de l'écran où se poursuit une demande, selon son rang dans le circuit. */
export function screenFor(stage: number): string {
  if (stage <= 1) return 'prelevements';
  if (stage <= 3) return 'saisie';
  if (stage === 4) return 'validation';
  return 'compte-rendu';
}
