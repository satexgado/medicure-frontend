import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ImagingFilter, ImagingOptions, ImagingRequestView, ImagingStatus, NewRequestBody, PatientHit, PrescriberRow, QueuePage } from './imaging.model';

@Injectable({ providedIn: 'root' })
export class ImagingService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/imaging`;

  private req(id: number): string {
    return `${this.api}/requests/${id}`;
  }

  options(): Observable<ImagingOptions> {
    return this.http.get<ImagingOptions>(`${this.api}/options`);
  }

  counts(): Observable<Record<string, number>> {
    return this.http.get<Record<string, number>>(`${this.api}/counts`);
  }

  queue(status: ImagingFilter, q: string, page: number, perPage: number): Observable<QueuePage> {
    let params = new HttpParams().set('status', status).set('page', page).set('per_page', perPage);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<QueuePage>(`${this.api}/requests`, { params });
  }

  show(id: number): Observable<ImagingRequestView> {
    return this.http.get<ImagingRequestView>(this.req(id));
  }

  patients(q: string): Observable<PatientHit[]> {
    return this.http.get<PatientHit[]>(`${this.api}/patients`, { params: new HttpParams().set('q', q) });
  }

  create(body: NewRequestBody): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.api}/requests`, body);
  }

  slots(id: number, date: string): Observable<{ times: string[] }> {
    return this.http.get<{ times: string[] }>(`${this.req(id)}/slots`, { params: new HttpParams().set('date', date) });
  }

  schedule(id: number, startsAt: string, preparation: string): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/schedule`, { starts_at: startsAt, preparation: preparation.trim() || null });
  }

  perform(id: number): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/perform`, {});
  }

  openReport(id: number): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/report/open`, {});
  }

  saveReport(id: number, model: string | null, findings: string, conclusion: string): Observable<ImagingRequestView> {
    return this.http.put<ImagingRequestView>(`${this.req(id)}/report`, { model, findings, conclusion });
  }

  reschedule(id: number, startsAt: string, preparation: string): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/reschedule`, { starts_at: startsAt, preparation: preparation.trim() || null });
  }

  cancel(id: number, reason: string): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/cancel`, { reason });
  }

  correct(id: number, findings: string, conclusion: string, reason: string): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/report/correct`, { findings, conclusion, reason });
  }

  validate(id: number): Observable<ImagingRequestView> {
    return this.http.post<ImagingRequestView>(`${this.req(id)}/report/validate`, {});
  }

  addImages(id: number, files: File[]): Observable<ImagingRequestView> {
    const form = new FormData();
    files.forEach((f) => form.append('images[]', f));
    return this.http.post<ImagingRequestView>(`${this.req(id)}/images`, form);
  }

  deleteImage(imageId: number): Observable<ImagingRequestView> {
    return this.http.delete<ImagingRequestView>(`${this.api}/images/${imageId}`);
  }

  imageUrl(imageId: number): string {
    return `${this.api}/images/${imageId}`;
  }

  forPatient(code: string): Observable<PrescriberRow[]> {
    return this.http.get<PrescriberRow[]>(`${this.api}/patients/${encodeURIComponent(code)}/results`);
  }

  pdf(id: number): Observable<Blob> {
    return this.http.get(`${this.req(id)}/report.pdf`, { responseType: 'blob' });
  }
}
