import { Permission } from '../models/auth/permission.enum';

export type NavBadge =
  | 'duplicates' | 'waiting' | 'callbacks' | 'critical' | 'lateCare' | 'nurseLate' | 'labCollections' | 'labEntry'
  | 'labValidation' | 'cashToCollect' | 'cashUnpaid' | 'toConfirm' | 'homeNew' | 'homeValidate' | 'phPrescriptions';

/** Sens d'une pastille : rouge = critique ou en retard, ocre = à traiter, neutre = pour information. */
export type BadgeTone = 'alert' | 'todo' | 'info';

export const BADGE_TONE: Record<NavBadge, BadgeTone> = {
  critical: 'alert', lateCare: 'alert', nurseLate: 'alert', cashUnpaid: 'alert',
  toConfirm: 'todo', callbacks: 'todo', labCollections: 'todo', labEntry: 'todo', labValidation: 'todo',
  cashToCollect: 'todo', homeNew: 'todo', homeValidate: 'todo', phPrescriptions: 'todo',
  waiting: 'info', duplicates: 'info',
};

/** Domaines du menu ; `top` (Accueil) et `footer` (Aide, Mon compte) vivent hors des sections repliables. */
export type NavGroupId =
  | 'top' | 'footer' | 'agenda' | 'patients' | 'soins' | 'labo' | 'imagerie' | 'hospit' | 'pharmacie' | 'caisse'
  | 'compta' | 'domicile' | 'direction' | 'qualite' | 'rh' | 'espace' | 'admin';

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

export const GROUP_LABEL = Object.fromEntries([
  ['top', 'Accueil'],
  ['footer', 'Compte et aide'],
  ...NAV_GROUPS.map((g) => [g.id, g.label]),
]) as Record<NavGroupId, string>;

export interface NavItem {
  label: string;
  icon: string;
  path: string;
  group: NavGroupId;
  /** Visible si l'utilisateur détient au moins une de ces permissions (vide = tout utilisateur connecté). */
  permissions: Permission[];
  /** Pastille de comptage (ex. doublons en attente). */
  badge?: NavBadge;
  /** Autres préfixes d'adresse qui rattachent une page de détail à cette entrée (l'entrée reste surlignée). */
  match?: string[];
  /** Rang dans le bloc « Principal » (les plus bas d'abord, les 4 premiers que la personne peut voir). */
  primary?: number;
  /** L'entrée ouvre une autre coque (application mobile du soignant). */
  external?: boolean;
}

/** Nombre d'entrées du bloc « Principal » (les épinglés passent d'abord, les écrans par défaut complètent jusque-là). */
export const MAX_PRINCIPAL = 4;
/** Nombre maximal d'écrans épinglés par personne. */
export const MAX_PINS = 8;

/** Accueil, Aide et Mon compte ont leur place fixe : on ne les épingle pas. */
export const isPinnable = (item: NavItem): boolean => item.group !== 'top' && item.group !== 'footer';

/** Une entrée par écran réellement livré ; les lots ajoutent leurs écrans ici. */
export const NAV_ITEMS: NavItem[] = [
  { label: 'Accueil', icon: 'home', path: '/', group: 'top', permissions: [] },
  { label: 'Aide', icon: 'help', path: '/aide', group: 'footer', permissions: [] },
  { label: 'Mon compte', icon: 'manage_accounts', path: '/compte', group: 'footer', permissions: [] },

  { label: 'Ma journée', icon: 'today', path: '/secretariat/journee', group: 'agenda', permissions: [Permission.AgendaVoir], badge: 'toConfirm', primary: 8 },
  { label: 'Agenda', icon: 'calendar_month', path: '/secretariat/agenda', group: 'agenda', permissions: [Permission.AgendaVoir] },
  { label: "Liste d'attente", icon: 'hourglass_top', path: '/secretariat/attente', group: 'agenda', permissions: [Permission.AgendaVoir], badge: 'waiting' },
  { label: 'À prévenir', icon: 'phone_in_talk', path: '/secretariat/prevenir', group: 'agenda', permissions: [Permission.AgendaVoir], badge: 'callbacks' },

  { label: 'Rechercher', icon: 'person_search', path: '/patients', group: 'patients', permissions: [Permission.DossierAdminVoir], primary: 6 },
  { label: 'Nouveau dossier', icon: 'person_add', path: '/patients/nouveau', group: 'patients', permissions: [Permission.DossierAdminCreer], primary: 7 },
  { label: 'Doublons à fusionner', icon: 'merge', path: '/patients/doublons', group: 'patients', permissions: [Permission.PatientMerge], badge: 'duplicates' },

  { label: 'Mes patients', icon: 'stethoscope', path: '/medecin/journee', group: 'soins', permissions: [Permission.DossierMedicalVoir], badge: 'critical', primary: 3, match: ['/medecin/patient', '/medecin/consultation'] },
  { label: 'Suivi des soins', icon: 'assignment', path: '/medecin/suivi', group: 'soins', permissions: [Permission.PrescriptionsSoinsVoir], badge: 'lateCare', primary: 4 },
  { label: 'Mes soins', icon: 'medication', path: '/infirmier/soins', group: 'soins', permissions: [Permission.PrescriptionsSoinsVoir], badge: 'nurseLate', primary: 5, match: ['/infirmier/conflits'] },
  { label: 'Constantes', icon: 'monitor_heart', path: '/infirmier/constantes', group: 'soins', permissions: [Permission.DossierMedicalVoir] },
  { label: 'Courbes', icon: 'show_chart', path: '/infirmier/courbes', group: 'soins', permissions: [Permission.DossierMedicalVoir] },
  { label: 'Transmissions', icon: 'forum', path: '/infirmier/transmissions', group: 'soins', permissions: [Permission.DossierMedicalVoir] },

  { label: 'Suivi des demandes', icon: 'view_kanban', path: '/laboratoire/suivi', group: 'labo', permissions: [Permission.LaboratoireVoir] },
  { label: 'Prélèvements', icon: 'colorize', path: '/laboratoire/prelevements', group: 'labo', permissions: [Permission.LaboratoireVoir], badge: 'labCollections', primary: 9 },
  { label: 'Saisie des résultats', icon: 'edit_note', path: '/laboratoire/saisie', group: 'labo', permissions: [Permission.LaboratoireVoir], badge: 'labEntry', primary: 10 },
  { label: 'Validation', icon: 'verified', path: '/laboratoire/validation', group: 'labo', permissions: [Permission.LaboratoireValider], badge: 'labValidation', primary: 11 },
  { label: 'Corrections', icon: 'history_edu', path: '/laboratoire/corrections', group: 'labo', permissions: [Permission.LaboratoireValider] },
  { label: 'Compte rendu', icon: 'description', path: '/laboratoire/compte-rendu', group: 'labo', permissions: [Permission.LaboratoireVoir] },

  { label: "Demandes d'imagerie", icon: 'radiology', path: '/imagerie/demandes', group: 'imagerie', permissions: [Permission.ImagerieVoir], primary: 12, match: ['/imagerie/programmer', '/imagerie/compte-rendu'] },
  { label: 'Vue prescripteur', icon: 'folder_shared', path: '/imagerie/prescripteur', group: 'imagerie', permissions: [Permission.ImagerieVoir] },
  { label: 'Planning du bloc', icon: 'medical_services', path: '/bloc/planning', group: 'imagerie', permissions: [Permission.BlocVoir], primary: 15, match: ['/bloc'] },
  { label: 'Maternité', icon: 'pregnant_woman', path: '/maternite/dossiers', group: 'imagerie', permissions: [Permission.MaterniteVoir], primary: 16, match: ['/maternite'] },

  { label: 'Tableau des urgences', icon: 'emergency', path: '/urgences/tableau', group: 'hospit', permissions: [Permission.UrgencesVoir], primary: 13, match: ['/urgences'] },
  { label: 'Plan des lits', icon: 'bed', path: '/hospitalisation/plan', group: 'hospit', permissions: [Permission.HospitalisationVoir], primary: 14, match: ['/hospitalisation'] },

  { label: 'Tableau de bord', icon: 'dashboard', path: '/pharmacie/tableau-de-bord', group: 'pharmacie', permissions: [Permission.PharmacieVoir] },
  { label: 'Catalogue', icon: 'inventory_2', path: '/pharmacie/catalogue', group: 'pharmacie', permissions: [Permission.PharmacieVoir] },
  { label: 'Dispensation', icon: 'local_pharmacy', path: '/pharmacie/dispensation', group: 'pharmacie', permissions: [Permission.PharmacieVoir], badge: 'phPrescriptions', primary: 2 },
  { label: 'Entrées en stock', icon: 'move_to_inbox', path: '/pharmacie/entrees', group: 'pharmacie', permissions: [Permission.PharmacieVoir] },
  { label: 'Transferts et inventaire', icon: 'swap_horiz', path: '/pharmacie/stock', group: 'pharmacie', permissions: [Permission.PharmacieVoir] },
  { label: 'Commandes et rapports', icon: 'shopping_cart', path: '/pharmacie/commandes', group: 'pharmacie', permissions: [Permission.PharmacieVoir] },

  { label: 'À encaisser', icon: 'point_of_sale', path: '/caisse/jour', group: 'caisse', permissions: [Permission.CaisseVoir], badge: 'cashToCollect', primary: 1 },
  { label: 'Impayés', icon: 'pending_actions', path: '/caisse/impayes', group: 'caisse', permissions: [Permission.CaisseVoir], badge: 'cashUnpaid' },
  { label: 'Opérations', icon: 'receipt_long', path: '/caisse/operations', group: 'caisse', permissions: [Permission.CaisseVoir] },
  { label: 'Clôture de caisse', icon: 'lock', path: '/caisse/cloture', group: 'caisse', permissions: [Permission.CaisseVoir] },

  { label: 'Synthèse comptable', icon: 'query_stats', path: '/comptabilite/synthese', group: 'compta', permissions: [Permission.ComptabiliteVoir], primary: 18 },
  { label: 'Dépenses', icon: 'payments', path: '/comptabilite/depenses', group: 'compta', permissions: [Permission.ComptabiliteVoir] },
  { label: 'Fournisseurs', icon: 'local_shipping', path: '/comptabilite/fournisseurs', group: 'compta', permissions: [Permission.ComptabiliteVoir] },
  { label: 'Tiers payants', icon: 'handshake', path: '/comptabilite/tiers-payants', group: 'compta', permissions: [Permission.ComptabiliteVoir] },
  { label: 'Plan de comptes', icon: 'account_tree', path: '/comptabilite/plan-comptes', group: 'compta', permissions: [Permission.ComptabiliteVoir] },
  { label: 'Rapprochements', icon: 'compare_arrows', path: '/comptabilite/rapprochements', group: 'compta', permissions: [Permission.ComptabiliteVoir] },
  { label: 'Exports et rapports', icon: 'download', path: '/comptabilite/exports', group: 'compta', permissions: [Permission.ComptabiliteVoir] },

  { label: 'Ma tournée', icon: 'route', path: '/soignant/tournee', group: 'domicile', permissions: [Permission.VisitesDomicileVoir], external: true, match: ['/soignant'] },
  { label: 'Demandes de visite', icon: 'list_alt', path: '/domicile/demandes', group: 'domicile', permissions: [Permission.VisitesDomicileVoir], badge: 'homeNew', primary: 20 },
  { label: 'Carte', icon: 'map', path: '/domicile/carte', group: 'domicile', permissions: [Permission.VisitesDomicileVoir] },
  { label: 'Hors zone', icon: 'rule', path: '/domicile/hors-zone', group: 'domicile', permissions: [Permission.VisitesDomicileVoir], badge: 'homeValidate' },
  { label: 'Zones et forfaits', icon: 'tune', path: '/domicile/zones', group: 'domicile', permissions: [Permission.VisitesDomicileVoir] },

  { label: 'Direction générale', icon: 'monitoring', path: '/direction/generale', group: 'direction', permissions: [Permission.DirectionVoir], primary: 0 },
  { label: 'Direction médicale', icon: 'health_metrics', path: '/direction/medicale', group: 'direction', permissions: [Permission.DirectionVoir], primary: 0.5 },

  { label: 'Suivi des incidents', icon: 'flag', path: '/qualite/suivi', group: 'qualite', permissions: [Permission.QualiteVoir], primary: 22, match: ['/qualite/incident'] },
  { label: 'Indicateurs qualité', icon: 'insights', path: '/qualite/indicateurs', group: 'qualite', permissions: [Permission.QualiteVoir] },

  { label: 'Personnel', icon: 'badge', path: '/rh/personnel', group: 'rh', permissions: [Permission.RhVoir], primary: 19 },
  { label: 'Plannings', icon: 'calendar_view_month', path: '/rh/plannings', group: 'rh', permissions: [Permission.RhVoir] },
  { label: 'Absences et congés', icon: 'event_busy', path: '/rh/absences', group: 'rh', permissions: [Permission.RhVoir] },
  { label: 'Honoraires', icon: 'request_quote', path: '/rh/honoraires', group: 'rh', permissions: [Permission.RhExporter] },

  { label: 'Mes absences', icon: 'beach_access', path: '/rh/mes-absences', group: 'espace', permissions: [] },
  { label: 'Déclarer un incident', icon: 'report', path: '/qualite/declarer', group: 'espace', permissions: [] },

  { label: 'Utilisateurs', icon: 'group', path: '/admin/utilisateurs', group: 'admin', permissions: [Permission.AdministrationVoir], primary: 21 },
  { label: 'Rôles et droits', icon: 'admin_panel_settings', path: '/admin/roles', group: 'admin', permissions: [Permission.AdministrationVoir] },
  { label: "Journal d'audit", icon: 'history', path: '/admin/audit', group: 'admin', permissions: [Permission.AuditView] },
  { label: 'Paramétrage', icon: 'settings', path: '/admin/parametrage', group: 'admin', permissions: [Permission.AdministrationVoir] },
  { label: 'Référentiels', icon: 'library_books', path: '/admin/referentiels', group: 'admin', permissions: [Permission.ReferentielsVoir] },
];
