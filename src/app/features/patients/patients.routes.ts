import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';
import { PATIENT_ENTRY } from '../../shared/patient-views/patient-views';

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
    // Historique transversal : ouvert à toute personne qui lit au moins un module (le serveur filtre chaque famille par son droit).
    path: ':code/historique',
    canActivate: [permissionGuard],
    data: { permissions: PATIENT_ENTRY },
    loadComponent: () => import('./patient-historique/patient-historique.component').then((m) => m.PatientHistoriqueComponent),
  },
  {
    path: ':code',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierAdminVoir] },
    loadComponent: () => import('./patient-fiche/patient-fiche.component').then((m) => m.PatientFicheComponent),
  },
];
