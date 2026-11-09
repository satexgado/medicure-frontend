import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Permission } from '../models/auth/permission.enum';
import { AuthService } from '../services/auth.service';

// `inject()` n'est valable qu'avant le premier `await` : les dépendances sont donc résolues en tête de garde.

/** Exige une session ouverte ; sinon redirige vers la connexion. */
export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.bootstrapSession();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/connexion']);
  // Mot de passe provisoire : rien d'autre que « Mon compte » tant qu'il n'est pas changé (le serveur refuse le reste de toute façon).
  if (auth.user()?.must_change_password && !state.url.startsWith('/compte')) return router.createUrlTree(['/compte'], { queryParams: { obligatoire: 1 } });

  return true;
};

/** Exige au moins une des permissions de `route.data.permissions` (jamais un nom de rôle). */
export const permissionGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.bootstrapSession();
  if (!auth.isAuthenticated()) return router.createUrlTree(['/connexion']);

  const required = (route.data['permissions'] as Permission[] | undefined) ?? [];
  return auth.hasAnyPermission(required) ? true : router.createUrlTree(['/acces-refuse']);
};
