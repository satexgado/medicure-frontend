import { Routes } from '@angular/router';

/** Sections de l'écran Référentiels (chacune est une page paresseuse). Les droits sont vérifiés par le serveur à chaque appel. */
export const REFERENTIELS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'hospitalisation' },
  { path: 'hospitalisation', loadComponent: () => import('./hospitalisation/ref-hospital.component').then((m) => m.RefHospitalComponent) },
  { path: 'bloc', loadComponent: () => import('./theatre/ref-theatre.component').then((m) => m.RefTheatreComponent) },
  { path: 'imagerie', loadComponent: () => import('./imagerie/ref-imaging.component').then((m) => m.RefImagingComponent) },
  { path: 'pharmacie', loadComponent: () => import('./pharmacie/ref-pharmacy.component').then((m) => m.RefPharmacyComponent) },
  { path: 'finances', loadComponent: () => import('./finances/ref-finance.component').then((m) => m.RefFinanceComponent) },
  { path: 'laboratoire', loadComponent: () => import('./laboratoire/ref-lab.component').then((m) => m.RefLabComponent) },
  { path: 'personnel', loadComponent: () => import('./personnel/ref-staff.component').then((m) => m.RefStaffComponent) },
  { path: 'listes', loadComponent: () => import('./listes/listes.component').then((m) => m.ListesComponent) },
];
