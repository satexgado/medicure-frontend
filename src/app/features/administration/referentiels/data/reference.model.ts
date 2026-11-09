/** Liste de choix ou texte modifiable (GET /reference/lists) : la valeur de départ vient des fichiers de configuration du serveur. */
export interface ReferenceListRow {
  key: string;
  group: string;
  label: string;
  kind: 'list' | 'text' | 'map';
  min?: number;
  max?: number;
  len: number;
  /** Libellés qui doivent rester dans la liste (le code s'y réfère). */
  keep?: string[];
  /** Pour une table libellé → nature : les natures permises (code → libellé). */
  options?: Record<string, string>;
  value: string[] | string | Record<string, string>;
  default: string[] | string | Record<string, string>;
  edited: boolean;
}

/** Hospitalisation : services, chambres (regroupement de lits par nom) et lits (GET /reference/hospital). */
export interface RefBed {
  id: number;
  code: string;
  bed_type: string;
  status: string;
  active: boolean;
  /** Séjour en cours ou réservation : le lit ne bouge pas. */
  busy: boolean;
  /** A déjà servi : son code est figé et il ne se supprime plus (on le désactive). */
  used: boolean;
}

export interface RefRoom {
  service: string;
  room: string;
  beds: RefBed[];
}

export interface RefService {
  id: number;
  code: string;
  label: string;
  active: boolean;
  beds: number;
}

export interface RefHospital {
  services: RefService[];
  rooms: RefRoom[];
  bed_types: Record<string, string>;
}

export interface RoomForm {
  service: string;
  room: string;
  count: number;
  prefix?: string;
  numbering: 'letters' | 'numbers';
}

/** Bloc opératoire : salles (GET /reference/theatre). */
export interface RefRoomTheatre {
  id: number;
  name: string;
  active: boolean;
  /** Interventions programmées ou en cours dans la salle. */
  open: number;
  used: boolean;
}

export interface RefTheatre {
  rooms: RefRoomTheatre[];
}

/** Imagerie : appareils (GET /reference/imaging). */
export interface RefDevice {
  id: number;
  code: string;
  name: string;
  room: string | null;
  equipped: boolean;
  slot_minutes: number;
  groups: string[];
  preparation: string;
  active: boolean;
  pending: number;
  used: boolean;
}

export interface RefImaging {
  devices: RefDevice[];
  groups: string[];
}

export type DevicePatch = Partial<{ name: string; room: string | null; equipped: boolean; slot_minutes: number; groups: string[]; preparation: string }>;

/** Pharmacie : magasins de stock et catalogue des produits (GET /reference/pharmacy). */
export interface RefStore {
  id: number;
  code: string;
  name: string;
  active: boolean;
  /** Utilisé par l'application (central, urgences, bloc) : se renomme, ne se désactive pas. */
  is_system: boolean;
  /** Quantité totale en stock : un magasin ne se désactive que vide. */
  stock: number;
  used: boolean;
}

export interface RefDrug {
  id: number;
  name: string;
  forme: string;
  dose: string | null;
  family: string | null;
  category: string;
  threshold: number;
  unit_price: number;
  active: boolean;
  /** Déjà prescrit ou en stock : le changer de famille exige une confirmation. */
  used: boolean;
}

export interface RefPharmacy {
  locations: RefStore[];
  drugs: RefDrug[];
  forms: string[];
  categories: string[];
  families: string[];
}

export type DrugPatch = Partial<{ name: string; dose: string; forme: string; category: string; family: string | null; threshold: number; unit_price: number; confirm_family_change: boolean }>;

/** Finances : organismes de couverture, fournisseurs et tarifs (GET /reference/finance). */
export interface RefOrganism {
  id: number;
  name: string;
  type: string;
  rate_percent: number;
  valid_until: string;
  active: boolean;
  /** Rattaché à des factures ou bordereaux : son nom ne change plus. */
  used: boolean;
}

export interface RefSupplier {
  id: number;
  name: string;
  phone: string | null;
  active: boolean;
  used: boolean;
}

export interface RefTariff {
  id: number;
  code: string;
  label: string;
  category: string;
  group: string | null;
  price: number;
  active: boolean;
  field_billable: boolean;
  /** Lu par l'application (consultation, séjour, maternité, analyse d'urgence, soin à domicile) : ne se désactive pas. */
  system: boolean;
}

export interface RefFinance {
  organisms: RefOrganism[];
  organism_types: string[];
  suppliers: RefSupplier[];
  tariffs: RefTariff[];
  categories: string[];
}

export type OrganismBody = Partial<{ name: string; type: string; rate_percent: number; valid_until: string }>;
export type TariffBody = Partial<{ label: string; group: string | null; price: number; field_billable: boolean }>;

/** Laboratoire : examens, tubes et paramètres (GET /reference/lab). Bornes [bas, haut], null = pas de borne. */
export type Bounds = [number | null, number | null];

export interface RefLabParam {
  id: number;
  label: string;
  unit: string;
  active: boolean;
  /** A déjà des résultats : il se désactive mais ne se supprime pas. */
  used: boolean;
  ref_f: Bounds;
  ref_m: Bounds;
  ref_c: Bounds;
  crit: Bounds;
}

export interface RefLabTest {
  id: number;
  tariff_id: number;
  code: string;
  label: string;
  active: boolean;
  tube_label: string;
  tube_color: string;
  parameters: RefLabParam[];
}

export interface RefLab {
  tests: RefLabTest[];
  free_tariffs: { id: number; code: string; label: string }[];
}

export interface LabParamBody {
  label: string;
  unit: string;
  ref_f: Bounds;
  ref_m: Bounds;
  ref_c: Bounds;
  crit: Bounds;
}

/** Personnel : praticiens et fiches du personnel (GET /reference/staff). */
export interface RefPractitioner {
  id: number;
  name: string;
  short_name: string;
  specialty: string;
  room: string | null;
  phone: string | null;
  slot_minutes: number;
  consults: boolean;
  active: boolean;
  user_id: number | null;
  /** Travail ouvert : un praticien ne se désactive pas tant qu'il en reste. */
  open: { appointments: number; consultations: number; surgeries: number; stays: number };
}

export interface RefStaffMember {
  id: number;
  name: string;
  function: string;
  service: string;
  status: string;
  planned: boolean;
  active: boolean;
  upcoming_shifts: number;
}

export interface RefStaff {
  practitioners: RefPractitioner[];
  users: { id: number; name: string; login: string; practitioner_id: number | null }[];
  specialties: string[];
  slot_choices: number[];
  staff: RefStaffMember[];
  statuses: string[];
}

export type PractitionerBody = Partial<{ name: string; short_name: string; specialty: string; room: string | null; phone: string | null; consults: boolean; slot_minutes: number; user_id: number | null }>;
