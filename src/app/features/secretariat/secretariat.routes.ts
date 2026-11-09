import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const guard = { canActivate: [permissionGuard], data: { permissions: [Permission.AgendaVoir] } };

export const SECRETARIAT_ROUTES: Routes = [
  {
    path: '',
    ...guard,
    loadComponent: () => import('./secretariat-layout.component').then((m) => m.SecretariatLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'journee' },
      { path: 'journee', loadComponent: () => import('./journee/journee.component').then((m) => m.JourneeComponent) },
      { path: 'agenda', loadComponent: () => import('./agenda/agenda.component').then((m) => m.AgendaComponent) },
      { path: 'attente', loadComponent: () => import('./attente/attente.component').then((m) => m.AttenteComponent) },
      { path: 'prevenir', loadComponent: () => import('./prevenir/prevenir.component').then((m) => m.PrevenirComponent) },
    ],
  },
];
