import { Injector, inject, isDevMode, runInInjectionContext } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';
import { authGuard, permissionGuard } from './core/guards/permission.guard';
import { Permission } from './core/models/auth/permission.enum';
import { FLOW_ENTRY } from './features/parcours/flow.store';

/** « Ouvrir l'application sur… » : garde chargée à la demande (elle ne pèse pas dans le paquet initial). */
const landing: CanActivateFn = () => {
  const injector = inject(Injector);
  return import('./core/preferences/landing.guard').then((m) => runInInjectionContext(injector, () => m.landingGuard()));
};

export const routes: Routes = [
  {
    path: 'connexion',
    loadComponent: () => import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  // Portail patient : coque et session propres, hors de la coque du personnel.
  { path: 'portail', loadChildren: () => import('./features/portail/portail.routes').then((m) => m.PORTAIL_ROUTES) },
  // Application du soignant à domicile : coque mobile propre, hors de la coque du personnel.
  { path: 'soignant', loadChildren: () => import('./features/soignant/soignant.routes').then((m) => m.SOIGNANT_ROUTES) },
  // Écran de la salle d'attente (téléviseur) : ni coque ni session, une clé d'écran ; numéros appelés seulement.
  { path: 'salle', loadComponent: () => import('./features/salle/salle.component').then((m) => m.SalleComponent) },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', canActivate: [landing], loadComponent: () => import('./features/home/home.component').then((m) => m.HomeComponent) },
      // Page de style vivante (jetons, composants, icônes, clair et sombre) : en développement seulement.
      ...(isDevMode() ? [{ path: 'design-system', loadComponent: () => import('./features/design-system/design-system.component').then((m) => m.DesignSystemComponent) }] : []),
      // Parcours : « Qui est où ? » (le serveur filtre ensuite chaque couloir par son droit « voir »).
      { path: 'parcours', canActivate: [permissionGuard], data: { permissions: FLOW_ENTRY }, loadComponent: () => import('./features/parcours/parcours.component').then((m) => m.ParcoursComponent) },
      // Relève : ce qui a changé chez mes patients depuis la dernière équipe (le serveur filtre chaque famille par son droit « voir »).
      { path: 'releve', canActivate: [permissionGuard], data: { permissions: [Permission.HospitalisationVoir, Permission.UrgencesVoir] }, loadComponent: () => import('./features/releve/releve.component').then((m) => m.ReleveComponent) },
      { path: 'aide', loadComponent: () => import('./features/aide/aide.component').then((m) => m.AideComponent) },
      { path: 'aide/:slug', loadComponent: () => import('./features/aide/aide.component').then((m) => m.AideComponent) },
      { path: 'compte', loadComponent: () => import('./features/compte/compte.component').then((m) => m.CompteComponent) },
      { path: 'medecin', loadChildren: () => import('./features/medecin/medecin.routes').then((m) => m.MEDECIN_ROUTES) },
      { path: 'admin', loadChildren: () => import('./features/administration/administration.routes').then((m) => m.ADMINISTRATION_ROUTES) },
      { path: 'caisse', loadChildren: () => import('./features/caisse/caisse.routes').then((m) => m.CAISSE_ROUTES) },
      { path: 'domicile', loadChildren: () => import('./features/domicile/domicile.routes').then((m) => m.DOMICILE_ROUTES) },
      { path: 'direction', loadChildren: () => import('./features/direction/direction.routes').then((m) => m.DIRECTION_ROUTES) },
      { path: 'urgences', loadChildren: () => import('./features/urgences/urgences.routes').then((m) => m.URGENCES_ROUTES) },
      { path: 'hospitalisation', loadChildren: () => import('./features/hospitalisation/hospitalisation.routes').then((m) => m.HOSPITALISATION_ROUTES) },
      { path: 'qualite', loadChildren: () => import('./features/qualite/qualite.routes').then((m) => m.QUALITE_ROUTES) },
      { path: 'rh', loadChildren: () => import('./features/rh/rh.routes').then((m) => m.RH_ROUTES) },
      { path: 'maternite', loadChildren: () => import('./features/maternite/maternite.routes').then((m) => m.MATERNITE_ROUTES) },
      { path: 'imagerie', loadChildren: () => import('./features/imagerie/imagerie.routes').then((m) => m.IMAGERIE_ROUTES) },
      { path: 'comptabilite', loadChildren: () => import('./features/comptabilite/comptabilite.routes').then((m) => m.COMPTABILITE_ROUTES) },
      { path: 'bloc', loadChildren: () => import('./features/bloc/bloc.routes').then((m) => m.BLOC_ROUTES) },
      { path: 'pharmacie', loadChildren: () => import('./features/pharmacie/pharmacie.routes').then((m) => m.PHARMACIE_ROUTES) },
      { path: 'laboratoire', loadChildren: () => import('./features/laboratoire/laboratoire.routes').then((m) => m.LABORATOIRE_ROUTES) },
      { path: 'infirmier', loadChildren: () => import('./features/infirmier/infirmier.routes').then((m) => m.INFIRMIER_ROUTES) },
      { path: 'secretariat', loadChildren: () => import('./features/secretariat/secretariat.routes').then((m) => m.SECRETARIAT_ROUTES) },
      { path: 'patients', loadChildren: () => import('./features/patients/patients.routes').then((m) => m.PATIENTS_ROUTES) },
      { path: 'acces-refuse', loadComponent: () => import('./features/errors/forbidden.component').then((m) => m.ForbiddenComponent) },
      // Les écrans de chaque lot s'ajoutent ici, chacun protégé par permissionGuard + data.permissions.
    ],
  },
  { path: '**', redirectTo: '' },
];
