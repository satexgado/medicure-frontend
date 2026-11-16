import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { PortalService } from '../../features/portail/data/portal.service';
import { AuthService } from '../services/auth.service';

/** Une 401 hors connexion = session expirée : retour à l'écran de connexion (personnel ou portail patient, sessions distinctes). */
export const sessionInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const portal = inject(PortalService);
  return next(req).pipe(
    catchError((err: unknown) => {
      if (err instanceof HttpErrorResponse && err.status === 423) {
        // Session verrouillée par l'inactivité (appareil enregistré) : l'écran de verrouillage demande le mot de passe, rien n'est perdu.
        if (req.url.includes('/portal/')) portal.markLocked();
        else auth.markLocked();
      }
      // L'écran de la salle d'attente n'a pas de session : une clé refusée (401) le concerne lui seul, jamais la session du personnel.
      if (req.url.includes('/display/')) return throwError(() => err);
      if (err instanceof HttpErrorResponse && err.status === 401 && !req.url.endsWith('/login') && !req.url.endsWith('/me') && !req.url.endsWith('/register')) {
        if (req.url.includes('/portal/')) portal.handleSessionLost();
        else auth.handleSessionLost();
      }
      return throwError(() => err);
    }),
  );
};
