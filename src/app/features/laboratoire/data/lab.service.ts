import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { LabBoard, LabCard, LabCounts, LabDetail, LabLabel, LabReport, ValidationOutcome } from './lab.model';

@Injectable({ providedIn: 'root' })
export class LabService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/lab`;

  /** Pastilles du menu : à prélever, à saisir, à valider. */
  readonly counts = signal<LabCounts>({ collections: 0, entry: 0, validation: 0 });

  refreshCounts(): void {
    this.http.get<LabCounts>(`${this.api}/counts`).subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }

  board(filters: { urgent?: boolean; service?: string; practitioner_id?: number }): Observable<LabBoard> {
    let params = new HttpParams();
    if (filters.urgent) params = params.set('urgent', 1);
    if (filters.service) params = params.set('service', filters.service);
    if (filters.practitioner_id) params = params.set('practitioner_id', filters.practitioner_id);
    return this.http.get<LabBoard>(`${this.api}/board`, { params });
  }

  search(q: string): Observable<LabCard[]> {
    return this.http.get<LabCard[]>(`${this.api}/search`, { params: new HttpParams().set('q', q) });
  }

  collections(): Observable<LabCard[]> {
    return this.http.get<LabCard[]>(`${this.api}/collections`);
  }

  entry(): Observable<LabCard[]> {
    return this.http.get<LabCard[]>(`${this.api}/entry`);
  }

  validation(): Observable<LabDetail[]> {
    return this.http.get<LabDetail[]>(`${this.api}/validation`);
  }

  published(): Observable<LabDetail[]> {
    return this.http.get<LabDetail[]>(`${this.api}/published`);
  }

  detail(code: string): Observable<LabDetail> {
    return this.http.get<LabDetail>(`${this.api}/requests/${encodeURIComponent(code)}`);
  }

  labels(code: string): Observable<LabLabel[]> {
    return this.http.get<LabLabel[]>(`${this.api}/requests/${encodeURIComponent(code)}/labels`);
  }

  report(code: string): Observable<LabReport> {
    return this.http.get<LabReport>(`${this.api}/requests/${encodeURIComponent(code)}/report`);
  }

  reportPdf(code: string): Observable<Blob> {
    return this.http.get(`${this.api}/requests/${encodeURIComponent(code)}/report.pdf`, { responseType: 'blob' });
  }

  collected(code: string): Observable<LabCard> {
    return this.http.post<LabCard>(`${this.api}/requests/${encodeURIComponent(code)}/collected`, {});
  }

  received(code: string): Observable<LabCard> {
    return this.http.post<LabCard>(`${this.api}/requests/${encodeURIComponent(code)}/received`, {});
  }

  labelsPrinted(code: string): Observable<{ printed: boolean }> {
    return this.http.post<{ printed: boolean }>(`${this.api}/requests/${encodeURIComponent(code)}/labels-printed`, {});
  }

  saveResult(id: number, value: string, comment: string): Observable<LabDetail> {
    return this.http.put<LabDetail>(`${this.api}/results/${id}`, { value, comment });
  }

  submit(code: string): Observable<LabCard> {
    return this.http.post<LabCard>(`${this.api}/requests/${encodeURIComponent(code)}/submit`, {});
  }

  validate(codes: string[], pin: string, calls: Record<string, string> = {}): Observable<ValidationOutcome> {
    return this.http.post<ValidationOutcome>(`${this.api}/validate`, { codes, pin, calls });
  }

  transmit(code: string): Observable<LabCard> {
    return this.http.post<LabCard>(`${this.api}/requests/${encodeURIComponent(code)}/transmit`, {});
  }

  correct(resultId: number, value: string, reason: string): Observable<LabDetail> {
    return this.http.post<LabDetail>(`${this.api}/results/${resultId}/correct`, { value, reason });
  }
}
