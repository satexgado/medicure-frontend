import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.RhVoir] } };
// Les honoraires sont des données de paie : ils exigent le droit « exporter ».
const paie = { canActivate: [permissionGuard], data: { permissions: [Permission.RhExporter] } };

export const RH_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'personnel' },
  { path: 'personnel', ...voir, loadComponent: () => import('./personnel/personnel.component').then((m) => m.PersonnelComponent) },
  // Libre-service : tout membre du personnel demande SES absences (aucune permission de module).
  { path: 'mes-absences', loadComponent: () => import('./mes-absences/mes-absences.component').then((m) => m.MesAbsencesComponent) },
  { path: 'plannings', ...voir, loadComponent: () => import('./plannings/plannings.component').then((m) => m.PlanningsComponent) },
  { path: 'absences', ...voir, loadComponent: () => import('./absences/absences.component').then((m) => m.AbsencesComponent) },
  { path: 'honoraires', ...paie, loadComponent: () => import('./honoraires/honoraires.component').then((m) => m.HonorairesComponent) },
];
