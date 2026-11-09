import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.HospitalisationVoir] } };

export const HOSPITALISATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'plan' },
  { path: 'plan', ...voir, loadComponent: () => import('./plan/plan.component').then((m) => m.PlanComponent) },
  { path: 'sejour/:id', ...voir, loadComponent: () => import('./sejour/sejour.component').then((m) => m.SejourComponent) },
  { path: 'sortie/:id', ...voir, loadComponent: () => import('./sortie/sortie.component').then((m) => m.SortieComponent) },
];
