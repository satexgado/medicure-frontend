export type AccountCode = 'caisse' | 'banque' | 'mobile_money';
export type ExpenseStatus = 'Payée' | 'Partiel' | 'En retard' | 'Échéance proche' | 'À payer';

export interface Kpi {
  key: 'receipts' | 'expenses' | 'treasury' | 'receivables' | 'debts';
  label: string;
  value: number;
  sub: string;
}

export interface Summary {
  period: { code: string; label: string };
  kpis: Kpi[];
  months: { label: string; receipts: number; expenses: number }[];
  balances: { code: AccountCode; label: string; balance: number; opening: number; opening_on: string }[];
}

export interface ExpenseRow {
  id: number;
  code: string;
  date: string;
  label: string;
  supplier: string | null;
  reference: string | null;
  category: string;
  amount: number;
  paid: number;
  remaining: number;
  due: string | null;
  due_late: boolean;
  status: ExpenseStatus;
  has_attachment: boolean;
  attachment_name: string | null;
  payments: { date: string; amount: number; mode: string; by: string | null }[];
}

export interface ExpensePage {
  data: ExpenseRow[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface ClaimLine {
  id: number;
  invoice: string;
  patient: string;
  amount: number;
  reason: string | null;
}

export interface OrganismTotals {
  id: number;
  name: string;
  type: string;
  rate: number;
  to_send: number;
  sent: number;
  rejected: number;
  paid: number;
  outstanding: number;
}

export interface ClaimBatchView {
  id: number;
  code: string;
  organism: string;
  period: string;
  total: number;
  status: 'Envoyé' | 'Soldé';
  sent: string;
  settled_amount: number | null;
  claims: ClaimLine[];
}

export interface ClaimsOverview {
  organisms: OrganismTotals[];
  rejects: (ClaimLine & { organism: string; organism_id: number })[];
  batches: ClaimBatchView[];
  periods: { code: string; label: string }[];
}

export interface ReconRow {
  key: string;
  date: string;
  label: string;
  medicure: number | null;
  statement: number | null;
  gap: number;
  note: string | null;
  settled: boolean;
  editable: boolean;
}

export interface Reconciliation {
  account: AccountCode;
  accounts: Record<AccountCode, string>;
  period: { code: string; label: string };
  rows: ReconRow[];
  summary: { lines: number; to_justify: number; gap: number };
  balance: number | null;
  statements: { file: string; lines: number; by: string | null; at: string }[];
  transfers: { date: string; from: string; to: string; amount: number; label: string | null }[];
}

export interface ExportChoice {
  key: string;
  label: string;
  status: string;
}

export interface ExportProfileDef {
  delimiter: string;
  encoding: string;
  date_format: string;
  decimals: number;
  decimal_sep: string;
  header: boolean;
  eol: string;
  columns: { key: string; header: string }[];
}

export interface LedgerAccount {
  number: string;
  label: string;
  active: boolean;
}

export interface LedgerRole {
  role: string;
  label: string;
  number: string;
  default: string;
}

export interface LedgerView {
  accounts: LedgerAccount[];
  mapping: LedgerRole[];
  treasury: { code: string; label: string; opening: number; opening_on: string }[];
}

export interface ExportOptions {
  periods: { code: string; label: string }[];
  formats: Record<string, string>;
  presets: ExportChoice[];
  profiles: ExportChoice[];
  columns: Record<string, string>;
  date_formats: Record<string, string>;
  reports: Record<string, string>;
  categories: string[];
  payment_modes: string[];
  /** Taille maximale d'une pièce jointe (config/accounting.php). */
  attachment_max_bytes: number;
  /** Répertoire des fournisseurs en service (Référentiels) : proposés en suggestion, la saisie reste libre. */
  suppliers: string[];
  accounts: Record<AccountCode, string>;
}

export interface ExportPreview {
  count: number;
  debit: number;
  ready: boolean;
  message: string | null;
}
