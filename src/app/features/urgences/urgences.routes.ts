import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.UrgencesVoir] } };
const creer = { canActivate: [permissionGuard], data: { permissions: [Permission.UrgencesCreer] } };

export const URGENCES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tableau' },
  { path: 'tableau', ...voir, loadComponent: () => import('./tableau/tableau.component').then((m) => m.TableauComponent) },
  { path: 'arrivee', ...creer, loadComponent: () => import('./arrivee/arrivee.component').then((m) => m.ArriveeComponent) },
  { path: 'visite/:id', ...voir, loadComponent: () => import('./visite/visite.component').then((m) => m.VisiteComponent) },
  // Anciennes adresses : triage et fiche ne font plus qu'une seule page (la visite).
  { path: 'triage/:id', redirectTo: 'visite/:id' },
  { path: 'fiche/:id', redirectTo: 'visite/:id' },
];
