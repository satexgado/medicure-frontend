import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Approver, CashDay, CashInvoice, CashInvoiceRow, CashOperation, CashReceipt, Closing, PaymentOutcome, UnpaidPage } from './cash.model';

@Injectable({ providedIn: 'root' })
export class CashService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/cash`;

  /** Journée de caisse en cours (mise à jour par chaque lecture) : alimente le bandeau « journée clôturée ». */
  readonly day = signal<CashDay | null>(null);
  /** Pastilles du menu : à encaisser aujourd'hui, impayés des jours précédents. */
  readonly counts = signal<{ to_collect: number; unpaid: number; first?: { to_collect: string | null; unpaid: string | null } }>({ to_collect: 0, unpaid: 0 });

  refreshCounts(): void {
    this.http.get<{ to_collect: number; unpaid: number; first?: { to_collect: string | null; unpaid: string | null } }>(`${this.api}/counts`).subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }

  queue(q = ''): Observable<{ day: CashDay; invoices: CashInvoiceRow[] }> {
    return this.http.get<{ day: CashDay; invoices: CashInvoiceRow[] }>(`${this.api}/queue`, { params: q ? new HttpParams().set('q', q) : undefined });
  }

  invoice(code: string): Observable<CashInvoice> {
    return this.http.get<CashInvoice>(`${this.api}/invoices/${encodeURIComponent(code)}`);
  }

  operations(): Observable<{ day: CashDay; operations: CashOperation[]; cancel_reasons: string[] }> {
    return this.http.get<{ day: CashDay; operations: CashOperation[]; cancel_reasons: string[] }>(`${this.api}/operations`);
  }

  /** Impayés par pages (défilement infini) ; `total_due` porte sur toutes les factures ouvertes. */
  unpaid(page = 1, perPage = 25): Observable<UnpaidPage> {
    return this.http.get<UnpaidPage>(`${this.api}/unpaid`, { params: { page, per_page: perPage } });
  }

  closing(): Observable<Closing> {
    return this.http.get<Closing>(`${this.api}/closing`);
  }

  approvers(forAction: 'discount' | 'refund'): Observable<Approver[]> {
    return this.http.get<Approver[]>(`${this.api}/approvers`, { params: new HttpParams().set('for', forAction) });
  }

  receipt(paymentId: number): Observable<CashReceipt> {
    return this.http.get<CashReceipt>(`${this.api}/payments/${paymentId}/receipt`);
  }

  receiptPdf(paymentId: number): Observable<Blob> {
    return this.http.get(`${this.api}/payments/${paymentId}/receipt.pdf`, { responseType: 'blob' });
  }

  pay(code: string, body: { mode: string; amount: number; cash_received?: number; phone?: string; reference?: string }): Observable<PaymentOutcome> {
    return this.http.post<PaymentOutcome>(`${this.api}/invoices/${encodeURIComponent(code)}/payments`, body);
  }

  confirm(paymentId: number): Observable<PaymentOutcome> {
    return this.http.post<PaymentOutcome>(`${this.api}/payments/${paymentId}/confirm`, {});
  }

  abandon(paymentId: number): Observable<PaymentOutcome> {
    return this.http.post<PaymentOutcome>(`${this.api}/payments/${paymentId}/abandon`, {});
  }

  discount(code: string, body: { percent: number; approver_id: number; pin: string }): Observable<CashInvoice> {
    return this.http.post<CashInvoice>(`${this.api}/invoices/${encodeURIComponent(code)}/discount`, body);
  }

  cancel(paymentId: number, body: { reason: string; approver_id: number; pin: string }): Observable<CashOperation> {
    return this.http.post<CashOperation>(`${this.api}/payments/${paymentId}/cancel`, body);
  }

  remind(code: string): Observable<{ channel: string; last_reminder: string }> {
    return this.http.post<{ channel: string; last_reminder: string }>(`${this.api}/invoices/${encodeURIComponent(code)}/reminders`, {});
  }

  close(body: { counted: number; justification?: string }): Observable<Closing> {
    return this.http.post<Closing>(`${this.api}/closing`, body);
  }
}
