import { HttpErrorResponse } from '@angular/common/http';
import { BOARD_ACTIONS } from './lab.model';
import { errorText, screenFor } from './lab.util';

describe('lab.util', () => {
  it("renvoie l'écran où poursuivre une demande selon son rang dans le circuit", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(screenFor)).toEqual(['prelevements', 'prelevements', 'saisie', 'saisie', 'validation', 'compte-rendu', 'compte-rendu']);
  });

  it('a un bouton d\'action pour chaque étape sauf la dernière', () => {
    expect(Object.keys(BOARD_ACTIONS).map(Number)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(BOARD_ACTIONS[4]).toBe('Valider');
    expect(BOARD_ACTIONS[6]).toBeUndefined();
  });

  it('lit le motif du serveur : champ invalide avant message général avant texte par défaut', () => {
    const field = new HttpErrorResponse({ status: 422, error: { message: 'général', errors: { pin: ['Code trop court.'] } } });
    const general = new HttpErrorResponse({ status: 422, error: { message: 'Code de signature incorrect.' } });

    expect(errorText(field)).toBe('Code trop court.');
    expect(errorText(general)).toBe('Code de signature incorrect.');
    expect(errorText(new HttpErrorResponse({ status: 500 }))).toBe("L'opération a été refusée.");
  });
});
