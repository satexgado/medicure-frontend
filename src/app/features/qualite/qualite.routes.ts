import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.QualiteVoir] } };

export const QUALITE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'declarer' },
  // La déclaration est ouverte à tout le personnel connecté : aucune permission requise.
  { path: 'declarer', loadComponent: () => import('./declarer/declarer.component').then((m) => m.DeclarerComponent) },
  { path: 'suivi', ...voir, loadComponent: () => import('./suivi/suivi.component').then((m) => m.SuiviComponent) },
  { path: 'incident/:id', ...voir, loadComponent: () => import('./analyse/analyse.component').then((m) => m.AnalyseComponent) },
  { path: 'indicateurs', ...voir, loadComponent: () => import('./indicateurs/indicateurs.component').then((m) => m.IndicateursComponent) },
];
