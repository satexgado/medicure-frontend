import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.PharmacieVoir] } };

export const PHARMACIE_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pharmacie-layout.component').then((m) => m.PharmacieLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'tableau-de-bord' },
      { path: 'tableau-de-bord', ...voir, loadComponent: () => import('./dashboard/dashboard.component').then((m) => m.PharmacyDashboardComponent) },
      { path: 'catalogue', ...voir, loadComponent: () => import('./catalogue/catalogue.component').then((m) => m.PharmacyCatalogueComponent) },
      { path: 'dispensation', ...voir, loadComponent: () => import('./dispensation/dispensation.component').then((m) => m.PharmacyDispensationComponent) },
      { path: 'entrees', ...voir, loadComponent: () => import('./entrees/entrees.component').then((m) => m.PharmacyEntreesComponent) },
      { path: 'stock', ...voir, loadComponent: () => import('./stock/stock.component').then((m) => m.PharmacyStockComponent) },
      { path: 'commandes', ...voir, loadComponent: () => import('./commandes/commandes.component').then((m) => m.PharmacyCommandesComponent) },
    ],
  },
];
