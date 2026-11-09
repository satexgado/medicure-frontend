import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.MaterniteVoir] } };

export const MATERNITE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dossiers' },
  { path: 'dossiers', ...voir, loadComponent: () => import('./dossiers/dossiers.component').then((m) => m.DossiersComponent) },
  {
    path: 'dossier/:id',
    ...voir,
    loadComponent: () => import('./dossier/dossier.component').then((m) => m.DossierComponent),
    children: [
      { path: 'suivi', loadComponent: () => import('./dossier/suivi.component').then((m) => m.SuiviComponent) },
      { path: 'salle', loadComponent: () => import('./dossier/salle.component').then((m) => m.SalleComponent) },
      { path: 'accouchement', loadComponent: () => import('./dossier/accouchement.component').then((m) => m.AccouchementComponent) },
      { path: 'nouveau-ne', loadComponent: () => import('./dossier/nouveau-ne.component').then((m) => m.NouveauNeComponent) },
      { path: 'post-partum', loadComponent: () => import('./dossier/post-partum.component').then((m) => m.PostPartumComponent) },
      { path: 'mere-enfant', loadComponent: () => import('./dossier/mere-enfant.component').then((m) => m.MereEnfantComponent) },
    ],
  },
];
