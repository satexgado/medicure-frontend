export interface PortalSummary {
  results_active: boolean;
  identity_verified: boolean;
  new_results: number;
  documents: number;
  unpaid_bills: number;
  relatives: number;
}

export interface PortalImagingItem {
  id: string;
  exam: string;
  date: string;
  prescriber: string | null;
  validated_by: string | null;
  conclusion: string;
  corrected: boolean;
}

export interface PortalResultItem {
  id: string;
  title: string;
  date: string;
  prescriber: string | null;
  is_new: boolean;
}

export interface ResultRow {
  label: string;
  value: string;
  unit: string;
  reference: string;
  position: number | null;
  status: 'normal' | 'low' | 'high';
  note: string;
}

export interface PortalResult {
  id: string;
  title: string;
  date: string;
  prescriber: string | null;
  validated_by: string | null;
  rows: ResultRow[];
}

export interface PortalDocument {
  id: number;
  type: string;
  date: string;
  doctor: string | null;
  icon: string;
}

export interface BillItem {
  id: string;
  title: string;
  date: string;
  status: 'Payée' | 'Partielle' | 'Impayée';
  due: number;
}

export interface BillDetail extends BillItem {
  lines: { label: string; amount: number }[];
  total: number;
  coverage: number;
  coverage_label: string | null;
  discount: number;
  paid: number;
  receipts: { code: string; amount: number; date: string }[];
  pending: { mode: string; amount: number } | null;
  can_pay: boolean;
  modes: string[];
}

export interface FamilyMember {
  id: number;
  name: string;
  relation: string;
  status: 'Actif' | 'En attente';
  rights: { appointments: boolean; results: boolean; bills: boolean };
  rule: string;
}

export interface PortalFamily {
  children: FamilyMember[];
  companions: FamilyMember[];
}

export const BILL_TONE: Record<BillItem['status'], string> = { Payée: 'success', Partielle: 'warning', Impayée: 'danger' };

/** Une étape de « Ma visite aujourd’hui » : les mots viennent du serveur (config/flow.php → patient), l'interface n'en invente aucun. */
export interface VisitStep {
  key: string;
  label: string;
  state: 'active' | 'done';
  since: string | null;
  text: string | null;
  where: string | null;
  /** Nombre de personnes avant le patient à cette étape ; null quand l'étape n'est pas une file. */
  ahead: number | null;
  /** Le personnel vient d'appeler son numéro pour cette étape. */
  called: boolean;
  /** Code de sa facture du jour à régler (étape « Caisse ») ; null sinon. */
  bill: string | null;
}

export interface PortalVisit {
  today: boolean;
  over: boolean;
  /** Son numéro du jour (« 042 »), celui que l'écran de la salle d'attente appelle ; null s'il n'en a pas. */
  ticket: string | null;
  appointment: { time: string; doctor: string; specialty: string } | null;
  steps: VisitStep[];
  generated_at: string;
}
