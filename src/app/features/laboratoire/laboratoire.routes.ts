import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.LaboratoireVoir] } };
const valider = { canActivate: [permissionGuard], data: { permissions: [Permission.LaboratoireValider] } };

export const LABORATOIRE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'suivi' },
  { path: 'suivi', ...voir, loadComponent: () => import('./suivi/suivi.component').then((m) => m.LabSuiviComponent) },
  { path: 'prelevements', ...voir, loadComponent: () => import('./prelevements/prelevements.component').then((m) => m.LabPrelevementsComponent) },
  { path: 'saisie', ...voir, loadComponent: () => import('./saisie/saisie.component').then((m) => m.LabSaisieComponent) },
  { path: 'validation', ...valider, loadComponent: () => import('./validation/validation.component').then((m) => m.LabValidationComponent) },
  { path: 'corrections', ...valider, loadComponent: () => import('./corrections/corrections.component').then((m) => m.LabCorrectionsComponent) },
  { path: 'compte-rendu', ...voir, loadComponent: () => import('./compte-rendu/compte-rendu.component').then((m) => m.LabCompteRenduComponent) },
];
