import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.DirectionVoir] } };

export const DIRECTION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./direction-layout.component').then((m) => m.DirectionLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'generale' },
      { path: 'generale', ...voir, loadComponent: () => import('./generale/generale.component').then((m) => m.GeneraleComponent) },
      { path: 'medicale', ...voir, loadComponent: () => import('./medicale/medicale.component').then((m) => m.MedicaleComponent) },
    ],
  },
];
