export interface PharmacyDashboard {
  kpis: { ruptures: number; below_threshold: number; expiring: number; value: number };
  low: { name: string; threshold: number; stock: number; rupture: boolean }[];
  expiring: { id: number; name: string; lot: string; expires: string; days: number; quantity: number; location: string }[];
  windows: number[];
}

export interface CatalogLot {
  id: number;
  lot: string;
  location: string;
  expires: string;
  days: number;
  quantity: number;
  blocked: boolean;
  blocked_reason: string | null;
  expired: boolean;
}

/** Magasin en service (GET /pharmacy/locations) : colonne du catalogue et destination possible d'un transfert. */
export interface StoreLocation {
  code: string;
  name: string;
  transfer: boolean;
}

export interface CatalogRow {
  id: number;
  name: string;
  form: string;
  dose: string;
  category: string | null;
  threshold: number;
  unit_price: number;
  /** Stock disponible par magasin en service (code du magasin → quantité). */
  stocks: Partial<Record<string, number>>;
  total: number;
  tags: { key: 'available' | 'reserved' | 'expired' | 'blocked' | 'rupture'; label: string }[];
  lots: CatalogLot[];
}

export type PrescriptionStatus = 'En attente' | 'Partielle' | 'Délivrée';

export interface PrescriptionHead {
  id: number;
  patient: { code: string; name: string };
  prescriber: string | null;
  when: string;
  place: string;
  status?: PrescriptionStatus;
}

export interface PrescriptionLineView {
  id: number;
  name: string;
  form: string;
  dose: string;
  posology: string;
  in_catalog: boolean;
  prescribed: number | null;
  given: number;
  rest: number | null;
  open: boolean;
  unit_price: number;
  allergy: { substance: string } | null;
  lots: { id: number; lot: string; quantity: number; expires: string; fefo: boolean }[];
  no_stock: boolean;
  other_stock: number;
}

export interface PrescriptionDetail extends PrescriptionHead {
  lines: PrescriptionLineView[];
}

export interface OrderLine {
  id: number;
  drug_id: number;
  name: string;
  ordered: number;
  received: number;
  remaining: number;
  unit_price: number;
}

export interface PurchaseOrderView {
  id: number;
  code: string;
  supplier: string;
  status: 'Envoyée' | 'Partielle' | 'Reçue';
  sent: string;
  lines: OrderLine[];
}

export interface Suggestion {
  drug_id: number;
  name: string;
  stock: number;
  threshold: number;
  consumption: number;
  quantity: number;
  unit_price: number;
  amount: number;
}

export interface OrdersView {
  suggestions: Suggestion[];
  open: PurchaseOrderView[];
  recent: PurchaseOrderView[];
  supplier: string;
}

export interface InventorySheet {
  rows: { drug_id: number; name: string; theoretical: number }[];
  reasons: string[];
}

export interface PharmacyReport {
  month: string;
  consumption: { drug_id: number; name: string; quantity: number }[];
  losses: { total: number; by_reason: { reason: string; amount: number; percent: number }[] };
}

export const TAG_TONE: Record<CatalogRow['tags'][number]['key'], string> = {
  available: 'success',
  reserved: 'info',
  expired: 'danger',
  blocked: 'offline',
  rupture: 'danger',
};
