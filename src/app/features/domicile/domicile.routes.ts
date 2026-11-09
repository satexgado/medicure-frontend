import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.VisitesDomicileVoir] } };

export const DOMICILE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./domicile-layout.component').then((m) => m.DomicileLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'demandes' },
      { path: 'demandes', ...voir, loadComponent: () => import('./file/file.component').then((m) => m.HomeFileComponent) },
      { path: 'carte', ...voir, loadComponent: () => import('./carte/carte.component').then((m) => m.HomeMapComponent) },
      { path: 'hors-zone', ...voir, loadComponent: () => import('./hors-zone/hors-zone.component').then((m) => m.HomeOutZoneComponent) },
      { path: 'zones', ...voir, loadComponent: () => import('./zones/zones.component').then((m) => m.HomeZonesComponent) },
    ],
  },
];
