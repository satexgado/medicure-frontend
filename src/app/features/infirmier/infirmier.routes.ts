import { inject } from '@angular/core';
import { Router, Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const soins = { canActivate: [permissionGuard], data: { permissions: [Permission.PrescriptionsSoinsVoir] } };
// Écran « Patient » : soins (prescriptions_soins.voir) OU onglets du dossier (dossier_medical.voir) ; chaque onglet dit lui-même le droit qui manque.
const patientScreen = { canActivate: [permissionGuard], data: { permissions: [Permission.PrescriptionsSoinsVoir, Permission.DossierMedicalVoir] } };
// Les conflits de synchronisation se lisent et se résolvent avec `dossier_medical.modifier` côté serveur : la route doit l'exiger aussi.
const conflits = { canActivate: [permissionGuard], data: { permissions: [Permission.DossierMedicalModifier] } };

/**
 * Anciennes adresses (signets, liens) : l'écran « Patient » les remplace. Sans patient dans l'adresse (`?patient=`),
 * on retourne à « Mes soins » pour en choisir un.
 */
function toPatient(onglet: string) {
  return ({ queryParams }: { queryParams: Record<string, string | undefined> }) => {
    const code = queryParams['patient'];
    return code ? inject(Router).createUrlTree(['/infirmier/patient', code], { queryParams: { onglet } }) : '/infirmier/soins';
  };
}

export const INFIRMIER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/infirmier-layout.component').then((m) => m.InfirmierLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'soins' },
      { path: 'soins', ...soins, loadComponent: () => import('./soins/soins.component').then((m) => m.SoinsComponent) },
      { path: 'patient/:code', ...patientScreen, loadComponent: () => import('./patient/patient-page.component').then((m) => m.PatientPageComponent) },
      { path: 'constantes', redirectTo: toPatient('constantes') },
      { path: 'courbes', redirectTo: toPatient('courbes') },
      { path: 'transmissions', redirectTo: toPatient('transmissions') },
      { path: 'conflits', ...conflits, loadComponent: () => import('./conflits/conflits.component').then((m) => m.ConflitsComponent) },
    ],
  },
];
