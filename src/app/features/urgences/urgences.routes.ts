import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.UrgencesVoir] } };
const creer = { canActivate: [permissionGuard], data: { permissions: [Permission.UrgencesCreer] } };

export const URGENCES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'tableau' },
  { path: 'tableau', ...voir, loadComponent: () => import('./tableau/tableau.component').then((m) => m.TableauComponent) },
  { path: 'arrivee', ...creer, loadComponent: () => import('./arrivee/arrivee.component').then((m) => m.ArriveeComponent) },
  { path: 'triage/:id', ...voir, loadComponent: () => import('./triage/triage.component').then((m) => m.TriageComponent) },
  { path: 'fiche/:id', ...voir, loadComponent: () => import('./fiche/fiche.component').then((m) => m.FicheUrgenceComponent) },
];
