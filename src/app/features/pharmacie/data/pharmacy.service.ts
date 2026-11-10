import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CatalogRow, InventorySheet, OrdersView, PharmacyDashboard, PharmacyReport, PrescriptionDetail, PrescriptionHead, StoreLocation,
} from './pharmacy.model';

export interface DispenseItem {
  line_id: number;
  lot_id: number;
  quantity: number;
}

export interface ReceiveLine {
  line_id: number;
  received: number;
  lot: string;
  expires: string;
  price: number | null;
}

@Injectable({ providedIn: 'root' })
export class PharmacyService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/pharmacy`;

  /** Pastilles du menu : ordonnances à délivrer. */
  readonly counts = signal<{ prescriptions: number; low: number; first?: { prescriptions: string | null } }>({ prescriptions: 0, low: 0 });

  refreshCounts(): void {
    this.http.get<{ prescriptions: number; low: number; first?: { prescriptions: string | null } }>(`${this.api}/counts`).subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }

  dashboard(): Observable<PharmacyDashboard> {
    return this.http.get<PharmacyDashboard>(`${this.api}/dashboard`);
  }

  locations(): Observable<StoreLocation[]> {
    return this.http.get<StoreLocation[]>(`${this.api}/locations`);
  }

  catalog(): Observable<CatalogRow[]> {
    return this.http.get<CatalogRow[]>(`${this.api}/catalog`);
  }

  prescriptions(): Observable<PrescriptionHead[]> {
    return this.http.get<PrescriptionHead[]>(`${this.api}/prescriptions`);
  }

  prescription(id: number): Observable<PrescriptionDetail> {
    return this.http.get<PrescriptionDetail>(`${this.api}/prescriptions/${id}`);
  }

  dispense(id: number, items: DispenseItem[]): Observable<{ delivered: number; amount: number; prescription: PrescriptionDetail }> {
    return this.http.post<{ delivered: number; amount: number; prescription: PrescriptionDetail }>(`${this.api}/prescriptions/${id}/dispense`, { items });
  }

  orders(): Observable<OrdersView> {
    return this.http.get<OrdersView>(`${this.api}/orders`);
  }

  sendOrder(lines: { drug_id: number; quantity: number }[]): Observable<{ code: string; orders: OrdersView }> {
    return this.http.post<{ code: string; orders: OrdersView }>(`${this.api}/orders`, { lines });
  }

  receive(orderId: number, lines: ReceiveLine[]): Observable<{ status: string; orders: OrdersView }> {
    return this.http.post<{ status: string; orders: OrdersView }>(`${this.api}/orders/${orderId}/receive`, { lines });
  }

  transfer(drugId: number, to: string, quantity: number): Observable<{ catalog: CatalogRow[] }> {
    return this.http.post<{ catalog: CatalogRow[] }>(`${this.api}/transfers`, { drug_id: drugId, to, quantity });
  }

  block(lotId: number, blocked: boolean, reason: string): Observable<{ catalog: CatalogRow[] }> {
    return this.http.post<{ catalog: CatalogRow[] }>(`${this.api}/lots/${lotId}/block`, { blocked, reason });
  }

  inventory(): Observable<InventorySheet> {
    return this.http.get<InventorySheet>(`${this.api}/inventory`);
  }

  validateInventory(counts: { drug_id: number; counted: number; reason?: string }[]): Observable<{ code: string; gaps: number; sheet: InventorySheet['rows'] }> {
    return this.http.post<{ code: string; gaps: number; sheet: InventorySheet['rows'] }>(`${this.api}/inventory`, { counts });
  }

  report(month: string): Observable<PharmacyReport> {
    return this.http.get<PharmacyReport>(`${this.api}/report`, { params: new HttpParams().set('month', month) });
  }

  exportReport(month: string): Observable<Blob> {
    return this.http.get(`${this.api}/report/export`, { params: new HttpParams().set('month', month), responseType: 'blob' });
  }
}
