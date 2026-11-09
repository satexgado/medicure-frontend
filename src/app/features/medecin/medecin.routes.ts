import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';
import { ConsultationStore } from './consultation/consultation.store';
import { PatientFileStore } from './data/patient-file.store';

const medical = { canActivate: [permissionGuard], data: { permissions: [Permission.DossierMedicalVoir] } };

export const MEDECIN_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'journee' },
  { path: 'journee', ...medical, loadComponent: () => import('./journee/medecin-journee.component').then((m) => m.MedecinJourneeComponent) },
  {
    path: 'suivi',
    canActivate: [permissionGuard],
    data: { permissions: [Permission.PrescriptionsSoinsVoir] },
    loadComponent: () => import('./suivi/suivi.component').then((m) => m.SuiviComponent),
  },
  {
    // Le bandeau patient et le dossier chargé sont partagés par le dossier et la consultation (store fourni au niveau de la route).
    path: 'patient/:code',
    // Le dossier d'un nouveau-né s'ouvre aussi depuis la maternité de sa mère (accès lié, lecture seule, contrôlé par le serveur).
    canActivate: [permissionGuard],
    data: { permissions: [Permission.DossierMedicalVoir, Permission.MaterniteVoir] },
    providers: [PatientFileStore],
    loadComponent: () => import('./patient/patient-layout.component').then((m) => m.PatientLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./dossier/dossier.component').then((m) => m.DossierComponent) },
      {
        path: 'consultation/:id',
        ...medical,
        providers: [ConsultationStore],
        loadComponent: () => import('./consultation/consultation-page.component').then((m) => m.ConsultationPageComponent),
      },
    ],
  },
];
