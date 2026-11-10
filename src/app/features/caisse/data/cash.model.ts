export type InvoiceStatus = 'Impayée' | 'Partielle' | 'Payée';

export interface CashDay {
  date: string;
  opened_at: string;
  locked: boolean;
  closed_at: string | null;
  closed_by: string | null;
  float: number;
}

export interface CashPatient {
  code: string;
  nom_complet: string;
}

export interface CashInvoiceRow {
  code: string;
  patient: CashPatient;
  patient_phone: string;
  origin: string;
  status: InvoiceStatus;
  due: number;
  since: string;
}

export interface CashLine {
  label: string;
  origin: string;
  amount: number;
  coverage: number;
  patient_part: number;
}

export interface CashInvoice extends CashInvoiceRow {
  patient_phone: string;
  coverage_label: string;
  coverage_percent: number;
  coverage_type: string;
  lines: CashLine[];
  totals: { total: number; coverage: number; discount: number; paid: number; due: number };
  discount: { percent: number; by: string | null };
  pending_payment: { id: number; mode: string; amount: number; phone: string | null } | null;
}

export interface CashOperation {
  id: number;
  time: string;
  receipt: string | null;
  patient: string;
  patient_code: string;
  mode: string;
  amount: number;
  status: string;
  kind: 'payment' | 'reversal';
  note: string | null;
  invoice: string | null;
  cashier: string;
  can_cancel: boolean;
  can_confirm: boolean;
}

export interface CashReceipt {
  id: string;
  date: string;
  time: string;
  patient: string;
  invoice: string | null;
  mode: string;
  amount: number;
  kind: 'payment' | 'reversal';
  due: number;
  cashier: string;
  lines: { label: string; patient_part: number }[];
  clinic: { name: string; line: string };
}

export interface PaymentOutcome {
  payment: CashOperation;
  receipt: CashReceipt | null;
  invoice: CashInvoice | null;
}

export interface UnpaidRow extends CashInvoiceRow {
  channel: 'portail' | 'téléphone';
  last_reminder: string;
}

export interface UnpaidPage {
  total_due: number;
  invoices: UnpaidRow[];
  meta: { current_page: number; last_page: number; total: number };
}

export interface Closing {
  day: CashDay;
  modes: { label: string; n: number; total: number }[];
  total: number;
  float: number;
  expected_cash: number;
  pending: number;
  counted: number | null;
  gap: number | null;
  justification: string | null;
}

export interface Approver {
  id: number;
  name: string;
}

/** Modes de paiement et leur nature : espèces (monnaie rendue), mobile (confirmation du patient), virement (référence). */
export const PAYMENT_MODES: { label: string; kind: 'cash' | 'mobile' | 'transfer' }[] = [
  { label: 'Espèces', kind: 'cash' },
  { label: 'Orange Money', kind: 'mobile' },
  { label: 'Moov Money', kind: 'mobile' },
  { label: 'Wave', kind: 'mobile' },
  { label: 'Virement', kind: 'transfer' },
];

export const STATUS_TONE: Record<string, string> = { Impayée: 'danger', Partielle: 'warning', Payée: 'success' };
