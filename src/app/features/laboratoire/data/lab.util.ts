export { errorText } from '../../../core/utils/http-error.util';

/** Ancre de l'écran où se poursuit une demande, selon son rang dans le circuit. */
export function screenFor(stage: number): string {
  if (stage <= 1) return 'prelevements';
  if (stage <= 3) return 'saisie';
  if (stage === 4) return 'validation';
  return 'compte-rendu';
}
