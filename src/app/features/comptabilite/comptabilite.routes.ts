import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.ComptabiliteVoir] } };

export const COMPTABILITE_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'synthese' },
  { path: 'synthese', ...voir, loadComponent: () => import('./synthese/synthese.component').then((m) => m.SyntheseComponent) },
  { path: 'depenses', ...voir, loadComponent: () => import('./depenses/depenses.component').then((m) => m.DepensesComponent) },
  { path: 'fournisseurs', ...voir, loadComponent: () => import('./fournisseurs/fournisseurs.component').then((m) => m.FournisseursComponent) },
  { path: 'tiers-payants', ...voir, loadComponent: () => import('./tiers-payants/tiers-payants.component').then((m) => m.TiersPayantsComponent) },
  { path: 'rapprochements', ...voir, loadComponent: () => import('./rapprochements/rapprochements.component').then((m) => m.RapprochementsComponent) },
  { path: 'plan-comptes', ...voir, loadComponent: () => import('./plan/plan-comptes.component').then((m) => m.PlanComptesComponent) },
  { path: 'exports', ...voir, loadComponent: () => import('./exports/exports.component').then((m) => m.ExportsComponent) },
];
