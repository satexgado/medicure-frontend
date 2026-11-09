import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AccountCode, ClaimsOverview, ExpensePage, ExpenseRow, ExportOptions, ExportPreview, ExportProfileDef, LedgerView, Reconciliation, Summary } from './accounting.model';

export interface ExpenseBody {
  /** TVA incluse dans le montant (facultatif). */
  vat_amount?: number | null;
  label: string;
  supplier: string;
  category: string;
  amount: number;
  due_on: string | null;
  mode: string;
  attachment: File | null;
}

@Injectable({ providedIn: 'root' })
export class AccountingService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/accounting`;

  summary(period: string): Observable<Summary> {
    return this.http.get<Summary>(`${this.api}/summary`, { params: new HttpParams().set('period', period) });
  }

  expenses(q: string, category: string | null, page: number, perPage: number): Observable<ExpensePage> {
    let params = new HttpParams().set('page', page).set('per_page', perPage);
    if (q.trim()) params = params.set('q', q.trim());
    if (category) params = params.set('category', category);
    return this.http.get<ExpensePage>(`${this.api}/expenses`, { params });
  }

  createExpense(b: ExpenseBody): Observable<ExpenseRow> {
    const form = new FormData();
    form.set('label', b.label);
    form.set('category', b.category);
    form.set('amount', String(b.amount));
    form.set('mode', b.mode);
    if (b.supplier.trim()) form.set('supplier', b.supplier.trim());
    if (b.vat_amount) form.set('vat_amount', String(b.vat_amount));
    if (b.due_on) form.set('due_on', b.due_on);
    if (b.attachment) form.set('attachment', b.attachment);
    return this.http.post<ExpenseRow>(`${this.api}/expenses`, form);
  }

  payExpense(id: number, amount: number, mode: string, reference: string): Observable<ExpenseRow> {
    return this.http.post<ExpenseRow>(`${this.api}/expenses/${id}/payments`, { amount, mode, reference: reference.trim() || null });
  }

  attachmentUrl(id: number): string {
    return `${this.api}/expenses/${id}/attachment`;
  }

  suppliers(): Observable<ExpenseRow[]> {
    return this.http.get<ExpenseRow[]>(`${this.api}/suppliers`);
  }

  claims(): Observable<ClaimsOverview> {
    return this.http.get<ClaimsOverview>(`${this.api}/claims`);
  }

  generateBatch(organismId: number, period: string): Observable<ClaimsOverview> {
    return this.http.post<ClaimsOverview>(`${this.api}/claims/batches`, { organism_id: organismId, period });
  }

  settleBatch(id: number, received: number, reference: string, rejects: Record<number, string>): Observable<ClaimsOverview> {
    return this.http.post<ClaimsOverview>(`${this.api}/claims/batches/${id}/settle`, { received, reference: reference.trim() || null, rejects });
  }

  fixClaim(id: number): Observable<ClaimsOverview> {
    return this.http.post<ClaimsOverview>(`${this.api}/claims/${id}/fix`, {});
  }

  reconciliation(account: AccountCode, period: string): Observable<Reconciliation> {
    return this.http.get<Reconciliation>(`${this.api}/reconciliation`, { params: new HttpParams().set('account', account).set('period', period) });
  }

  justify(account: AccountCode, period: string, key: string, text: string): Observable<Reconciliation> {
    return this.http.put<Reconciliation>(`${this.api}/reconciliation/notes`, { account, key, text }, { params: new HttpParams().set('period', period) });
  }

  importStatement(account: AccountCode, file: File): Observable<{ lines: number; matched: number; message: string }> {
    const form = new FormData();
    form.set('account', account);
    form.set('file', file);
    return this.http.post<{ lines: number; matched: number; message: string }>(`${this.api}/reconciliation/statements`, form);
  }

  transfer(from: AccountCode, to: AccountCode, amount: number, label: string): Observable<unknown> {
    return this.http.post(`${this.api}/transfers`, { from, to, amount, label: label.trim() || null });
  }

  ledger(): Observable<LedgerView> {
    return this.http.get<LedgerView>(`${this.api}/ledger`);
  }

  addAccount(number: string, label: string): Observable<Pick<LedgerView, 'accounts' | 'mapping'>> {
    return this.http.post<Pick<LedgerView, 'accounts' | 'mapping'>>(`${this.api}/ledger/accounts`, { number, label });
  }

  setRole(role: string, number: string): Observable<Pick<LedgerView, 'accounts' | 'mapping'>> {
    return this.http.put<Pick<LedgerView, 'accounts' | 'mapping'>>(`${this.api}/ledger/roles`, { role, number });
  }

  resetRole(role: string): Observable<Pick<LedgerView, 'accounts' | 'mapping'>> {
    return this.http.delete<Pick<LedgerView, 'accounts' | 'mapping'>>(`${this.api}/ledger/roles/${encodeURIComponent(role)}`);
  }

  setOpening(account: string, balance: number, on: string): Observable<LedgerView> {
    return this.http.put<LedgerView>(`${this.api}/treasury/${account}/opening`, { balance, on });
  }

  saveProfile(name: string, definition: ExportProfileDef): Observable<{ id: number; name: string }> {
    return this.http.post<{ id: number; name: string }>(`${this.api}/export/profiles`, { name, definition });
  }

  deleteProfile(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/export/profiles/${id}`);
  }

  book(kind: 'balance' | 'ledger' | 'journals', period: string, format: 'xlsx' | 'pdf'): Observable<Blob> {
    return this.http.get(`${this.api}/books/${kind}`, { params: new HttpParams().set('period', period).set('format', format), responseType: 'blob' });
  }

  payroll(month: string): Observable<{ code: string; amount: number; label: string }> {
    return this.http.post<{ code: string; amount: number; label: string }>(`${this.api}/payroll`, { month });
  }

  exportOptions(): Observable<ExportOptions> {
    return this.http.get<ExportOptions>(`${this.api}/export/options`);
  }

  exportPreview(period: string): Observable<ExportPreview> {
    return this.http.get<ExportPreview>(`${this.api}/export/preview`, { params: new HttpParams().set('period', period) });
  }

  /** Télécharge un fichier d'écritures ou un état (le serveur applique les mêmes filtres que l'écran). */
  download(path: 'export' | `reports/${string}`, period: string, format?: string): Observable<Blob> {
    let params = new HttpParams().set('period', period);
    if (format) params = params.set('format', format);
    return this.http.get(`${this.api}/${path}`, { params, responseType: 'blob' });
  }
}
