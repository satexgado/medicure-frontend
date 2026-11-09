import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.ImagerieVoir] } };
const modifier = { canActivate: [permissionGuard], data: { permissions: [Permission.ImagerieModifier] } };

export const IMAGERIE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'demandes' },
  { path: 'demandes', ...voir, loadComponent: () => import('./demandes/demandes.component').then((m) => m.DemandesComponent) },
  { path: 'programmer/:id', ...modifier, loadComponent: () => import('./programmation/programmation.component').then((m) => m.ProgrammationComponent) },
  { path: 'compte-rendu/:id', ...voir, loadComponent: () => import('./compte-rendu/compte-rendu.component').then((m) => m.CompteRenduComponent) },
  { path: 'prescripteur', ...voir, loadComponent: () => import('./prescripteur/prescripteur.component').then((m) => m.PrescripteurComponent) },
];
