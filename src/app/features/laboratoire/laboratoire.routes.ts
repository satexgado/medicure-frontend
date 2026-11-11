import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.LaboratoireVoir] } };

/**
 * Anciennes adresses des 5 écrans : leurs étapes sont dans le tiroir d'une demande. Avec `?code=DEM-…` on ouvre ce tiroir à la bonne étape ;
 * sans code, on retourne au suivi (filtre « À valider » pour la validation en lot).
 */
function toSuivi(etape: string, lot = false) {
  return ({ queryParams }: { queryParams: Record<string, string | undefined> }) => {
    const code = queryParams['code'];
    if (code) return inject(Router).createUrlTree(['/laboratoire/suivi'], { queryParams: { demande: code, etape } });
    return inject(Router).createUrlTree(['/laboratoire/suivi'], { queryParams: lot ? { lot: 1 } : {} });
  };
}

export const LABORATOIRE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'suivi' },
  { path: 'suivi', ...voir, loadComponent: () => import('./suivi/suivi.component').then((m) => m.LabSuiviComponent) },
  { path: 'prelevements', redirectTo: toSuivi('prelevement') },
  { path: 'saisie', redirectTo: toSuivi('saisie') },
  { path: 'validation', redirectTo: toSuivi('validation', true) },
  { path: 'corrections', redirectTo: toSuivi('correction') },
  { path: 'compte-rendu', redirectTo: toSuivi('compte-rendu') },
];
