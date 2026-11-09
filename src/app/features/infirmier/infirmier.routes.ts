import { Routes } from '@angular/router';
import { permissionGuard } from '../../core/guards/permission.guard';
import { Permission } from '../../core/models/auth/permission.enum';

const soins = { canActivate: [permissionGuard], data: { permissions: [Permission.PrescriptionsSoinsVoir] } };
const dossier = { canActivate: [permissionGuard], data: { permissions: [Permission.DossierMedicalVoir] } };
// Les conflits de synchronisation se lisent et se résolvent avec `dossier_medical.modifier` côté serveur : la route doit l'exiger aussi.
const conflits = { canActivate: [permissionGuard], data: { permissions: [Permission.DossierMedicalModifier] } };

export const INFIRMIER_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout/infirmier-layout.component').then((m) => m.InfirmierLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'soins' },
      { path: 'soins', ...soins, loadComponent: () => import('./soins/soins.component').then((m) => m.SoinsComponent) },
      { path: 'constantes', ...dossier, loadComponent: () => import('./constantes/constantes.component').then((m) => m.ConstantesComponent) },
      { path: 'courbes', ...dossier, loadComponent: () => import('./courbes/courbes.component').then((m) => m.CourbesComponent) },
      { path: 'transmissions', ...dossier, loadComponent: () => import('./transmissions/transmissions.component').then((m) => m.TransmissionsComponent) },
      { path: 'conflits', ...conflits, loadComponent: () => import('./conflits/conflits.component').then((m) => m.ConflitsComponent) },
    ],
  },
];
