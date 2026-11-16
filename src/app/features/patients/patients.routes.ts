import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

// Routes statiques avant `:code`, sinon le paramètre les avale.
export const PATIENTS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierAdminVoir] },
    loadComponent: () => import('./patient-search/patient-search.component').then((m) => m.PatientSearchComponent),
  },
  {
    path: 'nouveau',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierAdminCreer] },
    loadComponent: () => import('./patient-create/patient-create.component').then((m) => m.PatientCreateComponent),
  },
  {
    path: 'doublons',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.PatientMerge] },
    loadComponent: () => import('./patient-merge/patient-merge.component').then((m) => m.PatientMergeComponent),
  },
  {
    // Correction de la fiche : même formulaire que la création, pré-rempli.
    path: ':code/modifier',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierAdminModifier] },
    loadComponent: () => import('./patient-create/patient-create.component').then((m) => m.PatientCreateComponent),
  },
  {
    path: ':code',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierAdminVoir] },
    loadComponent: () => import('./patient-fiche/patient-fiche.component').then((m) => m.PatientFicheComponent),
  },
];
