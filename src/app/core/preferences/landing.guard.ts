import { inject } from '@angular/core';
import { Router, UrlTree } from '@angular/router';
import { NavModel } from '../../layout/shell/nav-model.service';
import { AuthService } from '../services/auth.service';
import { PreferencesService } from './preferences.service';

/**
 * « Ouvrir l'application sur… » : à la première arrivée sur l'accueil d'une session de navigateur, mène la personne à l'écran qu'elle a
 * choisi (écran de démarrage de son compte). Une seule fois : le lien « Accueil » du menu mène ensuite bien à l'accueil. N'agit que sur
 * l'accueil (jamais sur un lien direct) et seulement vers un écran que la personne peut ouvrir aujourd'hui (le droit a pu être retiré).
 */
export const landingGuard = async (): Promise<boolean | UrlTree> => {
  const auth = inject(AuthService);
  const prefs = inject(PreferencesService);
  const router = inject(Router);
  const model = inject(NavModel);
  await auth.bootstrapSession();
  if (!auth.isAuthenticated() || prefs.landingDone) return true;
  prefs.landingDone = true;
  // Un lien « Personnaliser mon accueil » (depuis Mon compte) doit arriver sur l'accueil, pas en repartir.
  if (router.getCurrentNavigation()?.extractedUrl.queryParamMap.has('personnaliser')) return true;
  const target = prefs.prefs().landing;
  if (!target || target === '/') return true;
  return model.visible().some((i) => i.path === target) ? router.parseUrl(target) : true;
};
