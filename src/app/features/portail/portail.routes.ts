import { Routes } from '@angular/router';
import { portalGuard, portalGuestGuard, portalOwnerGuard } from './data/portal.guard';

export const PORTAIL_ROUTES: Routes = [
  { path: 'connexion', canActivate: [portalGuestGuard], loadComponent: () => import('./auth/connexion.component').then((m) => m.PortailConnexionComponent) },
  { path: 'accompagnant', canActivate: [portalGuestGuard], loadComponent: () => import('./auth/accompagnant.component').then((m) => m.PortailAccompagnantComponent) },
  { path: 'mot-de-passe', canActivate: [portalGuestGuard], loadComponent: () => import('./auth/mot-de-passe.component').then((m) => m.PortailMotDePasseComponent) },
  { path: 'inscription', canActivate: [portalGuestGuard], loadComponent: () => import('./auth/inscription.component').then((m) => m.PortailInscriptionComponent) },
  {
    path: '',
    canActivate: [portalGuard],
    loadComponent: () => import('./shell/portail-shell.component').then((m) => m.PortailShellComponent),
    children: [
      { path: '', pathMatch: 'full', canActivate: [portalOwnerGuard], data: { title: 'Polyclinique Hèrè' }, loadComponent: () => import('./accueil/accueil.component').then((m) => m.PortailAccueilComponent) },
      { path: 'rdv', pathMatch: 'full', data: { title: 'Mes rendez-vous' }, loadComponent: () => import('./rendez-vous/rdv-liste.component').then((m) => m.PortailRdvListeComponent) },
      { path: 'rdv/nouveau', data: { title: 'Prendre rendez-vous', back: '/portail/rdv' }, loadComponent: () => import('./rendez-vous/reservation.component').then((m) => m.PortailReservationComponent) },
      { path: 'domicile', data: { title: 'Visite à domicile', back: '/portail' }, loadComponent: () => import('./domicile/domicile.component').then((m) => m.PortailDomicileComponent) },
      { path: 'resultats', pathMatch: 'full', data: { title: 'Mes résultats' }, loadComponent: () => import('./resultats/resultats.component').then((m) => m.PortailResultatsComponent) },
      { path: 'resultats/:id', data: { title: 'Résultat', back: '/portail/resultats' }, loadComponent: () => import('./resultats/resultat.component').then((m) => m.PortailResultatComponent) },
      { path: 'documents', data: { title: 'Mes documents', back: '/portail' }, loadComponent: () => import('./documents/documents.component').then((m) => m.PortailDocumentsComponent) },
      { path: 'factures', pathMatch: 'full', data: { title: 'Mes factures' }, loadComponent: () => import('./factures/factures.component').then((m) => m.PortailFacturesComponent) },
      { path: 'factures/:id', data: { title: 'Facture', back: '/portail/factures' }, loadComponent: () => import('./factures/facture.component').then((m) => m.PortailFactureComponent) },
      { path: 'proches', data: { title: 'Mes proches' }, loadComponent: () => import('./proches/proches.component').then((m) => m.PortailProchesComponent) },
      { path: 'profil', data: { title: 'Mon profil' }, loadComponent: () => import('./profil/profil.component').then((m) => m.PortailProfilComponent) },
      { path: 'appareils', data: { title: 'Mes appareils', back: '/portail/profil' }, loadComponent: () => import('./appareils/appareils.component').then((m) => m.PortailAppareilsComponent) },
      { path: 'infos', data: { title: 'Informations pratiques' }, loadComponent: () => import('./infos/infos.component').then((m) => m.PortailInfosComponent) },
      { path: 'notifications', data: { title: 'Notifications', back: '/portail' }, loadComponent: () => import('./notifications/notifications.component').then((m) => m.PortailNotificationsComponent) },
    ],
  },
];
