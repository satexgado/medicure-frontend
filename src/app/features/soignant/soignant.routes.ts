import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

export const SOIGNANT_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.VisitesDomicileVoir] },
    loadComponent: () => import('./shell/soignant-shell.component').then((m) => m.SoignantShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tournee' },
      { path: 'tournee', data: { title: 'Ma tournée' }, loadComponent: () => import('./tournee/tournee.component').then((m) => m.TourneeComponent) },
      { path: 'fiche', data: { title: 'Fiche de visite' }, loadComponent: () => import('./fiche/fiche.component').then((m) => m.FicheComponent) },
      { path: 'encaisser', data: { title: 'Encaissement' }, loadComponent: () => import('./encaisser/encaisser.component').then((m) => m.EncaisserComponent) },
      { path: 'envoi', data: { title: "File d'envoi" }, loadComponent: () => import('./envoi/envoi.component').then((m) => m.EnvoiComponent) },
    ],
  },
];
