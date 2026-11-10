import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.CaisseVoir] } };

export const CAISSE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./caisse-layout.component').then((m) => m.CaisseLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'jour' },
      { path: 'jour', ...voir, loadComponent: () => import('./jour/jour.component').then((m) => m.CashJourComponent) },
      { path: 'impayes', ...voir, loadComponent: () => import('./impayes/impayes.component').then((m) => m.CashImpayesComponent) },
      { path: 'operations', ...voir, loadComponent: () => import('./operations/operations.component').then((m) => m.CashOperationsComponent) },
      { path: 'journee', pathMatch: 'full', redirectTo: 'operations' },
      { path: 'cloture', ...voir, loadComponent: () => import('./cloture/cloture.component').then((m) => m.CashClotureComponent) },
    ],
  },
];
