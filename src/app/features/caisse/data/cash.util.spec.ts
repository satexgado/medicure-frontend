import { HttpErrorResponse } from '@angular/common/http';
import { errorText } from '../../../core/utils/http-error.util';
import { PAYMENT_MODES } from './cash.model';
import { daysSince, fcfa, signed, toAmount } from './cash.util';

describe('cash.util', () => {
  it('formate les montants en FCFA avec séparateur de milliers', () => {
    expect(fcfa(0)).toBe('0 FCFA');
    expect(fcfa(7050)).toBe('7 050 FCFA');
    expect(fcfa(1234567)).toBe('1 234 567 FCFA');
  });

  it('lit un montant saisi en ignorant espaces et lettres', () => {
    expect(toAmount('7 050 FCFA')).toBe(7050);
    expect(toAmount('')).toBe(0);
    expect(toAmount('abc')).toBe(0);
  });

  it('signe les écarts de caisse', () => {
    expect(signed(500)).toBe('+ 500 FCFA');
    expect(signed(-500)).toBe('− 500 FCFA');
    expect(signed(0)).toBe('0 FCFA');
  });

  it('range les cinq modes de paiement par nature', () => {
    expect(PAYMENT_MODES.map((m) => m.kind)).toEqual(['cash', 'mobile', 'mobile', 'mobile', 'transfer']);
  });

  it('lit le motif du serveur : champ invalide, sinon message, sinon texte par défaut', () => {
    expect(errorText(new HttpErrorResponse({ status: 422, error: { errors: { amount: ['Montant invalide.'] } } }))).toBe('Montant invalide.');
    expect(errorText(new HttpErrorResponse({ status: 422, error: { message: 'Cette facture est déjà soldée.' } }))).toBe('Cette facture est déjà soldée.');
    expect(errorText(new HttpErrorResponse({ status: 500 }))).toBe("L'opération a été refusée.");
  });
});

describe('daysSince', () => {
  it('compte les jours entiers depuis une date jj/mm/aaaa', () => {
    expect(daysSince('01/11/2026', new Date(2026, 10, 10, 15, 30))).toBe(9);
    expect(daysSince('10/11/2026', new Date(2026, 10, 10, 8, 0))).toBe(0);
  });

  it('renvoie 0 pour une date illisible ou dans le futur', () => {
    expect(daysSince('hier', new Date(2026, 10, 10))).toBe(0);
    expect(daysSince('20/11/2026', new Date(2026, 10, 10))).toBe(0);
  });
});
