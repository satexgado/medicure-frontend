import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PortalService } from './portal.service';

// `inject()` n'est valable qu'avant le premier `await`.

/** Exige une session de patient ; sinon renvoie vers la connexion du portail (jamais vers celle du personnel). */
export const portalGuard: CanActivateFn = async () => {
  const portal = inject(PortalService);
  const router = inject(Router);
  await portal.bootstrap();
  return portal.isAuthenticated() ? true : router.createUrlTree(['/portail/connexion']);
};

/** Réservé au patient : un accompagnant est renvoyé vers ses rendez-vous (le serveur refuse l'accès de toute façon). */
export const portalOwnerGuard: CanActivateFn = async () => {
  const portal = inject(PortalService);
  const router = inject(Router);
  await portal.bootstrap();
  return portal.user()?.companion ? router.createUrlTree(['/portail/rdv']) : true;
};

/** Écrans de connexion et d'inscription : un patient déjà connecté va directement à l'accueil. */
export const portalGuestGuard: CanActivateFn = async () => {
  const portal = inject(PortalService);
  const router = inject(Router);
  await portal.bootstrap();
  return portal.isAuthenticated() ? router.createUrlTree([portal.user()?.companion ? '/portail/rdv' : '/portail']) : true;
};
