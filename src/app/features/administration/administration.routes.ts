import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const admin = { canActivate: [permissionGuard], data: { permissions: [Permission.AdministrationVoir] } };
const audit = { canActivate: [permissionGuard], data: { permissions: [Permission.AuditView] } };

const reference = { canActivate: [permissionGuard], data: { permissions: [Permission.ReferentielsVoir] } };

export const ADMINISTRATION_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'utilisateurs' },
  { path: 'utilisateurs', ...admin, loadComponent: () => import('./utilisateurs/utilisateurs.component').then((m) => m.UtilisateursComponent) },
  { path: 'roles', ...admin, loadComponent: () => import('./roles/roles.component').then((m) => m.RolesComponent) },
  { path: 'audit', ...audit, loadComponent: () => import('./audit/audit.component').then((m) => m.AuditComponent) },
  {
    path: 'referentiels',
    ...reference,
    loadComponent: () => import('./referentiels/referentiels.component').then((m) => m.ReferentielsComponent),
    loadChildren: () => import('./referentiels/referentiels.routes').then((m) => m.REFERENTIELS_ROUTES),
  },
  { path: 'parametrage', ...admin, loadComponent: () => import('./parametrage/parametrage.component').then((m) => m.ParametrageComponent) },
];
