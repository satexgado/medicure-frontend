import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const voir = { canActivate: [permissionGuard], data: { permissions: [Permission.BlocVoir] } };

export const BLOC_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'planning' },
  { path: 'planning', ...voir, loadComponent: () => import('./planning/planning.component').then((m) => m.PlanningComponent) },
  {
    path: 'intervention/:id',
    ...voir,
    loadComponent: () => import('./intervention/intervention.component').then((m) => m.InterventionComponent),
    children: [
      { path: 'preparation', loadComponent: () => import('./intervention/preparation.component').then((m) => m.PreparationComponent) },
      { path: 'checklist', loadComponent: () => import('./intervention/checklist.component').then((m) => m.ChecklistComponent) },
      { path: 'anesthesie', loadComponent: () => import('./intervention/anesthesie.component').then((m) => m.AnesthesieComponent) },
      { path: 'compte-rendu', loadComponent: () => import('./intervention/compte-rendu.component').then((m) => m.CompteRenduComponent) },
    ],
  },
];
