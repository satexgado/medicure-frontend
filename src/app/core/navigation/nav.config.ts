import { Permission } from '../models/auth/permission.enum';

export type NavBadge =
  | 'duplicates' | 'waiting' | 'callbacks' | 'critical' | 'lateCare' | 'nurseLate' | 'labCollections' | 'labEntry'
  | 'labValidation' | 'labQueue' | 'cashToCollect' | 'cashUnpaid' | 'toConfirm' | 'homeNew' | 'homeValidate' | 'phPrescriptions'
  // « Ce qui m'attend » des métiers sans file (voir `RoleSignalsService`) : direction, comptabilité, RH, qualité, imagerie, urgences, maternité, hospitalisation.
  | 'directionAlerts' | 'expensesDue' | 'absencesPending' | 'incidentsLate' | 'imagingWork' | 'erLate' | 'postpartumDue' | 'dischargesReady';

/** Sens d'une pastille : rouge = critique ou en retard, ocre = à traiter, neutre = pour information. */
export type BadgeTone = 'alert' | 'todo' | 'info';

export const BADGE_TONE: Record<NavBadge, BadgeTone> = {
  critical: 'alert', lateCare: 'alert', nurseLate: 'alert', cashUnpaid: 'alert', incidentsLate: 'alert', erLate: 'alert', postpartumDue: 'alert',
  toConfirm: 'todo', callbacks: 'todo', labCollections: 'todo', labEntry: 'todo', labValidation: 'todo', labQueue: 'todo',
  cashToCollect: 'todo', homeNew: 'todo', homeValidate: 'todo', phPrescriptions: 'todo',
  directionAlerts: 'todo', expensesDue: 'todo', absencesPending: 'todo', imagingWork: 'todo', dischargesReady: 'todo',
  waiting: 'info', duplicates: 'info',
};

/** Verbe du bouton d'action de l'accueil pour chaque pastille (le bouton ouvre l'écran de l'entrée). */
export const BADGE_ACTION: Record<NavBadge, string> = {
  critical: 'Lire', lateCare: 'Voir', nurseLate: 'Faire', cashUnpaid: 'Voir',
  toConfirm: 'Confirmer', callbacks: 'Appeler', labCollections: 'Prélever', labEntry: 'Saisir', labValidation: 'Valider', labQueue: 'Traiter',
  cashToCollect: 'Encaisser', homeNew: 'Voir', homeValidate: 'Valider', phPrescriptions: 'Délivrer',
  waiting: 'Voir', duplicates: 'Voir',
  directionAlerts: 'Voir', expensesDue: 'Payer', absencesPending: 'Décider', incidentsLate: 'Analyser', imagingWork: 'Traiter', erLate: 'Voir', postpartumDue: 'Surveiller', dischargesReady: 'Valider',
};

/**
 * Domaines du menu ; `top` (Accueil) et `footer` (Aide, Mon compte) vivent hors des sections repliables ;
 * `autres` regroupe, repliés, les écrans visibles mais où la personne ne peut pas agir.
 */
export type NavGroupId =
  | 'top' | 'footer' | 'agenda' | 'patients' | 'soins' | 'labo' | 'imagerie' | 'hospit' | 'pharmacie' | 'caisse'
  | 'compta' | 'domicile' | 'direction' | 'qualite' | 'rh' | 'espace' | 'admin' | 'autres';

export interface NavGroup {
  id: NavGroupId;
  label: string;
}

/** Sections du menu, dans l'ordre d'affichage. */
export const NAV_GROUPS: NavGroup[] = [
  { id: 'agenda', label: 'Accueil et agenda' },
  { id: 'patients', label: 'Patients' },
  { id: 'soins', label: 'Soins et médical' },
  { id: 'labo', label: 'Laboratoire' },
  { id: 'imagerie', label: 'Imagerie, bloc, maternité' },
  { id: 'hospit', label: 'Hospitalisation et urgences' },
  { id: 'pharmacie', label: 'Pharmacie' },
  { id: 'caisse', label: 'Caisse' },
  { id: 'compta', label: 'Comptabilité' },
  { id: 'domicile', label: 'Soins à domicile' },
  { id: 'direction', label: 'Direction' },
  { id: 'qualite', label: 'Qualité' },
  { id: 'rh', label: 'Ressources humaines' },
  { id: 'espace', label: 'Mon espace' },
  { id: 'admin', label: 'Administration' },
];

/** Section finale, repliée par défaut : les écrans que la personne peut voir mais pas utiliser pour agir. */
export const OTHERS_GROUP: NavGroup = { id: 'autres', label: 'Autres écrans' };

export const GROUP_LABEL = Object.fromEntries([
  ['top', 'Accueil'],
  ['footer', 'Compte et aide'],
  ...NAV_GROUPS.map((g) => [g.id, g.label]),
  [OTHERS_GROUP.id, OTHERS_GROUP.label],
]) as Record<NavGroupId, string>;

export interface NavItem {
  label: string;
  icon: string;
  path: string;
  group: NavGroupId;
  /** Visible si l'utilisateur détient au moins une de ces permissions (vide = tout utilisateur connecté). */
  permissions: Permission[];
  /**
   * Droit d'AGIR sur l'écran (au moins un de) : sans lui, l'écran est consultable mais range dans « Autres écrans » et ne vient jamais
   * dans « Principal ». Absent = agir équivaut à voir (tableaux de bord et écrans de lecture : leur quotidien, c'est de les lire).
   */
  act?: Permission[];
  /** Onglet d'un autre écran : absent des listes du menu (barre, Principal, Autres écrans), présent pour les onglets, l'accueil et le saut rapide. Valeur = adresse de l'entrée du menu qui le porte. */
  tabOf?: string;
  /** Libellé de l'onglet quand il diffère de celui de l'entrée de menu (ex. entrée « Journée », onglet « Opérations »). */
  tabLabel?: string;
  /** Réservé aux comptes ayant une fiche praticien (les autres n'y verraient qu'un message d'impasse). */
  practitioner?: boolean;
  /** Réservé aux comptes ayant une fiche du personnel active (sinon le serveur répond « aucune fiche liée »). */
  staff?: boolean;
  /** Réservé aux soignants à domicile (case `home_care` du compte). */
  homeCare?: boolean;
  /** Pastille de comptage (ex. doublons en attente). */
  badge?: NavBadge;
  /** Autres préfixes d'adresse qui rattachent une page de détail à cette entrée (l'entrée reste surlignée). */
  match?: string[];
  /** Rang dans le bloc « Principal » (les plus bas d'abord, les 4 premiers que la personne peut voir ET utiliser). */
  primary?: number;
  /** L'entrée ouvre une autre coque (application mobile du soignant). */
  external?: boolean;
  /**
   * Écran d'orientation sans geste propre (ex. « Parcours des patients ») : toujours dans le quotidien de qui le voit, mais il ne compte pas
   * comme un endroit où la personne AGIT — un profil purement consultatif garde donc tout son menu (voir `splitDaily`).
   */
  ambient?: boolean;
}

/** Nombre d'entrées du bloc « Principal » (les épinglés passent d'abord, les écrans par défaut complètent jusque-là). */
export const MAX_PRINCIPAL = 4;
/** Nombre maximal d'écrans épinglés par personne. */
export const MAX_PINS = 8;

/** Accueil, Aide et Mon compte ont leur place fixe : on ne les épingle pas. */
export const isPinnable = (item: NavItem): boolean => item.group !== 'top' && item.group !== 'footer' && !item.tabOf;

const P = Permission;

/** Une entrée par écran réellement livré ; les lots ajoutent leurs écrans ici. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Accueil', icon: 'home', path: '/', group: 'top', permissions: [] },
  { label: 'Aide', icon: 'help', path: '/aide', group: 'footer', permissions: [] },
  { label: 'Mon compte', icon: 'manage_accounts', path: '/compte', group: 'footer', permissions: [] },

  { label: 'Parcours des patients', icon: 'timeline', path: '/parcours', group: 'agenda', permissions: [P.AgendaVoir, P.CaisseVoir, P.DossierMedicalVoir, P.LaboratoireVoir, P.ImagerieVoir, P.PharmacieVoir, P.UrgencesVoir], primary: 24, match: ['/parcours'], ambient: true },
  { label: 'Ma journée', icon: 'today', path: '/secretariat/journee', group: 'agenda', permissions: [P.AgendaVoir], act: [P.AgendaModifier], badge: 'toConfirm', primary: 8 },
  { label: 'Agenda', icon: 'calendar_month', path: '/secretariat/agenda', group: 'agenda', permissions: [P.AgendaVoir], act: [P.AgendaCreer, P.AgendaModifier] },
  { label: "Liste d'attente", icon: 'hourglass_top', path: '/secretariat/attente', group: 'agenda', permissions: [P.AgendaVoir], act: [P.AgendaCreer, P.AgendaModifier], badge: 'waiting' },
  { label: 'À prévenir', icon: 'phone_in_talk', path: '/secretariat/prevenir', group: 'agenda', permissions: [P.AgendaVoir], act: [P.AgendaModifier], badge: 'callbacks' },

  { label: 'Rechercher', icon: 'person_search', path: '/patients', group: 'patients', permissions: [P.DossierAdminVoir], act: [P.DossierAdminCreer, P.DossierAdminModifier], primary: 6 },
  { label: 'Nouveau dossier', icon: 'person_add', path: '/patients/nouveau', group: 'patients', permissions: [P.DossierAdminCreer], primary: 7 },
  { label: 'Doublons à fusionner', icon: 'merge', path: '/patients/doublons', group: 'patients', permissions: [P.PatientMerge], badge: 'duplicates' },

  { label: 'Mes patients', icon: 'stethoscope', path: '/medecin/journee', group: 'soins', permissions: [P.DossierMedicalVoir], act: [P.DossierMedicalModifier], practitioner: true, badge: 'critical', primary: 3, match: ['/medecin/patient', '/medecin/consultation'] },
  { label: 'Suivi des soins', icon: 'assignment', path: '/medecin/suivi', group: 'soins', permissions: [P.PrescriptionsSoinsVoir], practitioner: true, badge: 'lateCare', primary: 4 },
  { label: 'Mes soins', icon: 'medication', path: '/infirmier/soins', group: 'soins', permissions: [P.PrescriptionsSoinsVoir], act: [P.PrescriptionsSoinsModifier], badge: 'nurseLate', primary: 5, match: ['/infirmier/conflits', '/infirmier/patient'] },
  { label: 'Relève', icon: 'handover', path: '/releve', group: 'soins', permissions: [P.HospitalisationVoir, P.UrgencesVoir], primary: 5.5 },

  { label: 'Suivi des demandes', icon: 'view_kanban', path: '/laboratoire/suivi', group: 'labo', permissions: [P.LaboratoireVoir], act: [P.LaboratoireModifier, P.LaboratoireValider], badge: 'labQueue', primary: 9, match: ['/laboratoire'] },

  { label: "Demandes d'imagerie", icon: 'radiology', path: '/imagerie/demandes', group: 'imagerie', permissions: [P.ImagerieVoir], act: [P.ImagerieCreer, P.ImagerieModifier, P.ImagerieValider], badge: 'imagingWork', primary: 12, match: ['/imagerie/programmer', '/imagerie/compte-rendu'] },
  { label: 'Vue prescripteur', icon: 'folder_shared', path: '/imagerie/prescripteur', group: 'imagerie', permissions: [P.ImagerieVoir], act: [P.ImagerieCreer, P.ImagerieModifier], primary: 12.1 },
  { label: 'Planning du bloc', icon: 'medical_services', path: '/bloc/planning', group: 'imagerie', permissions: [P.BlocVoir], act: [P.BlocCreer, P.BlocModifier], primary: 15, match: ['/bloc'] },
  { label: 'Maternité', icon: 'pregnant_woman', path: '/maternite/dossiers', group: 'imagerie', permissions: [P.MaterniteVoir], act: [P.MaterniteCreer, P.MaterniteModifier], badge: 'postpartumDue', primary: 16, match: ['/maternite'] },

  { label: 'Tableau des urgences', icon: 'emergency', path: '/urgences/tableau', group: 'hospit', permissions: [P.UrgencesVoir], act: [P.UrgencesCreer, P.UrgencesModifier, P.UrgencesValider], badge: 'erLate', primary: 13, match: ['/urgences'] },
  { label: 'Plan des lits', icon: 'bed', path: '/hospitalisation/plan', group: 'hospit', permissions: [P.HospitalisationVoir], act: [P.HospitalisationCreer, P.HospitalisationModifier, P.HospitalisationValider], badge: 'dischargesReady', primary: 14, match: ['/hospitalisation'] },

  { label: 'Tableau de bord', icon: 'dashboard', path: '/pharmacie/tableau-de-bord', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieCreer, P.PharmacieModifier], tabOf: '/pharmacie/dispensation' },
  { label: 'Catalogue', icon: 'inventory_2', path: '/pharmacie/catalogue', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieModifier], tabOf: '/pharmacie/dispensation' },
  { label: 'Dispensation', icon: 'local_pharmacy', path: '/pharmacie/dispensation', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieCreer], badge: 'phPrescriptions', primary: 2 },
  { label: 'Entrées en stock', icon: 'move_to_inbox', path: '/pharmacie/entrees', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieModifier], tabOf: '/pharmacie/dispensation' },
  { label: 'Transferts et inventaire', icon: 'swap_horiz', path: '/pharmacie/stock', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieCreer, P.PharmacieValider], tabOf: '/pharmacie/dispensation' },
  { label: 'Commandes et rapports', icon: 'shopping_cart', path: '/pharmacie/commandes', group: 'pharmacie', permissions: [P.PharmacieVoir], act: [P.PharmacieModifier], tabOf: '/pharmacie/dispensation' },

  { label: 'À encaisser', icon: 'point_of_sale', path: '/caisse/jour', group: 'caisse', permissions: [P.CaisseVoir], act: [P.CaisseCreer], badge: 'cashToCollect', primary: 1 },
  { label: 'Impayés', icon: 'pending_actions', path: '/caisse/impayes', group: 'caisse', permissions: [P.CaisseVoir], act: [P.CaisseModifier], badge: 'cashUnpaid', tabOf: '/caisse/jour' },
  { label: 'Journée', tabLabel: 'Opérations', icon: 'receipt_long', path: '/caisse/operations', group: 'caisse', permissions: [P.CaisseVoir], act: [P.CaisseModifier, P.CaisseCreer], primary: 1.2, match: ['/caisse/journee'] },
  { label: 'Clôture de caisse', tabLabel: 'Clôture', icon: 'lock', path: '/caisse/cloture', group: 'caisse', permissions: [P.CaisseVoir], act: [P.CashCloseDay], tabOf: '/caisse/operations' },

  { label: 'Synthèse comptable', icon: 'query_stats', path: '/comptabilite/synthese', group: 'compta', permissions: [P.ComptabiliteVoir], primary: 18 },
  { label: 'Dépenses', icon: 'payments', path: '/comptabilite/depenses', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteCreer], badge: 'expensesDue', primary: 18.1 },
  { label: 'Fournisseurs', icon: 'local_shipping', path: '/comptabilite/fournisseurs', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteModifier] },
  { label: 'Tiers payants', icon: 'handshake', path: '/comptabilite/tiers-payants', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteModifier], primary: 18.2 },
  { label: 'Plan de comptes', icon: 'account_tree', path: '/comptabilite/plan-comptes', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteModifier] },
  { label: 'Rapprochements', icon: 'compare_arrows', path: '/comptabilite/rapprochements', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteCreer, P.ComptabiliteModifier], primary: 18.3 },
  { label: 'Exports et rapports', icon: 'download', path: '/comptabilite/exports', group: 'compta', permissions: [P.ComptabiliteVoir], act: [P.ComptabiliteExporter] },

  { label: 'Ma tournée', icon: 'route', path: '/soignant/tournee', group: 'domicile', permissions: [P.VisitesDomicileVoir], homeCare: true, external: true, match: ['/soignant'] },
  { label: 'Demandes de visite', icon: 'list_alt', path: '/domicile/demandes', group: 'domicile', permissions: [P.VisitesDomicileVoir], act: [P.VisitesDomicileModifier], badge: 'homeNew', primary: 20 },
  { label: 'Carte', icon: 'map', path: '/domicile/carte', group: 'domicile', permissions: [P.VisitesDomicileVoir], act: [P.VisitesDomicileModifier], primary: 20.2 },
  { label: 'Hors zone', icon: 'rule', path: '/domicile/hors-zone', group: 'domicile', permissions: [P.VisitesDomicileVoir], act: [P.VisitesDomicileValider], badge: 'homeValidate', primary: 20.1 },
  { label: 'Zones et forfaits', icon: 'tune', path: '/domicile/zones', group: 'domicile', permissions: [P.VisitesDomicileVoir], act: [P.VisitesDomicileModifier], primary: 20.3 },

  { label: 'Direction générale', icon: 'monitoring', path: '/direction/generale', group: 'direction', permissions: [P.DirectionVoir], badge: 'directionAlerts', primary: 0 },
  { label: 'Direction médicale', icon: 'health_metrics', path: '/direction/medicale', group: 'direction', permissions: [P.DirectionVoir], primary: 0.5 },

  { label: 'Suivi des incidents', icon: 'flag', path: '/qualite/suivi', group: 'qualite', permissions: [P.QualiteVoir], act: [P.QualiteModifier, P.QualiteCreer, P.QualiteValider], badge: 'incidentsLate', primary: 22, match: ['/qualite/incident'] },
  { label: 'Indicateurs qualité', icon: 'insights', path: '/qualite/indicateurs', group: 'qualite', permissions: [P.QualiteVoir], primary: 22.1 },

  { label: 'Personnel', icon: 'badge', path: '/rh/personnel', group: 'rh', permissions: [P.RhVoir], act: [P.RhCreer, P.RhModifier], primary: 19 },
  { label: 'Plannings', icon: 'calendar_view_month', path: '/rh/plannings', group: 'rh', permissions: [P.RhVoir], act: [P.RhModifier, P.RhValider], primary: 19.1 },
  { label: 'Absences et congés', icon: 'event_busy', path: '/rh/absences', group: 'rh', permissions: [P.RhVoir], act: [P.RhCreer, P.RhValider], badge: 'absencesPending', primary: 19.2 },
  { label: 'Honoraires', icon: 'request_quote', path: '/rh/honoraires', group: 'rh', permissions: [P.RhExporter], act: [P.RhValider, P.RhExporter], primary: 19.3 },

  { label: 'Mes absences', icon: 'beach_access', path: '/rh/mes-absences', group: 'espace', permissions: [], staff: true },
  { label: 'Déclarer un incident', icon: 'report', path: '/qualite/declarer', group: 'espace', permissions: [] },

  { label: 'Utilisateurs', icon: 'group', path: '/admin/utilisateurs', group: 'admin', permissions: [P.AdministrationVoir], act: [P.AdministrationCreer, P.AdministrationModifier], primary: 0.6 },
  { label: 'Rôles et droits', icon: 'admin_panel_settings', path: '/admin/roles', group: 'admin', permissions: [P.AdministrationVoir], act: [P.AdministrationModifier], primary: 0.7 },
  { label: "Journal d'audit", icon: 'history', path: '/admin/audit', group: 'admin', permissions: [P.AuditView], primary: 0.9 },
  { label: 'Paramétrage', icon: 'settings', path: '/admin/parametrage', group: 'admin', permissions: [P.AdministrationVoir], act: [P.AdministrationModifier], primary: 0.8 },
  { label: 'Référentiels', icon: 'library_books', path: '/admin/referentiels', group: 'admin', permissions: [P.ReferentielsVoir], act: [P.ReferentielsCreer, P.ReferentielsModifier] },
];

/** Droit d'agir effectif d'une entrée : celui qu'elle déclare, sinon son droit de voir (écran de lecture pure). */
export const actPermissions = (item: NavItem): Permission[] => item.act ?? item.permissions;
