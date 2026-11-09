import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { BlocOptions, PatientHit, Planning, ReadingBody, ScheduleBody, SlotRoom, Surgery } from './bloc.model';

@Injectable({ providedIn: 'root' })
export class BlocService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/bloc`;

  private op(id: number): string {
    return `${this.api}/interventions/${id}`;
  }

  options(): Observable<BlocOptions> {
    return this.http.get<BlocOptions>(`${this.api}/options`);
  }

  planning(date: string, view: 'day' | 'week'): Observable<Planning> {
    return this.http.get<Planning>(`${this.api}/planning`, { params: new HttpParams().set('date', date).set('view', view) });
  }

  slots(date: string, duration: number, surgeonId: number | null, anesthetistId: number | null): Observable<SlotRoom[]> {
    let params = new HttpParams().set('date', date).set('duration', duration);
    if (surgeonId) params = params.set('surgeon_id', surgeonId);
    if (anesthetistId) params = params.set('anesthetist_id', anesthetistId);
    return this.http.get<SlotRoom[]>(`${this.api}/slots`, { params });
  }

  patients(q: string): Observable<PatientHit[]> {
    return this.http.get<PatientHit[]>(`${this.api}/patients`, { params: new HttpParams().set('q', q) });
  }

  surgery(id: number): Observable<Surgery> {
    return this.http.get<Surgery>(this.op(id));
  }

  schedule(body: ScheduleBody): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.api}/interventions`, body);
  }

  cancel(id: number, reason: string): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/cancel`, { reason });
  }

  prep(id: number, key: string, done: boolean): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/prep/${key}`, { done });
  }

  setAsa(id: number, asa: number | null): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/asa`, { asa });
  }

  reportPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.op(id)}/report.pdf`, { responseType: 'blob' });
  }

  prepared(id: number): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/prepared`, {});
  }

  tick(id: number, phase: number, item: number, done: boolean): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/checklist/${phase}/${item}`, { done });
  }

  validatePhase(id: number, phase: number): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/checklist/${phase}/validate`, {});
  }

  addReading(id: number, body: ReadingBody): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/readings`, body);
  }

  aldrete(id: number, key: string, value: number): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/aldrete/${key}`, { value });
  }

  release(id: number): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/release`, {});
  }

  saveReport(id: number, model: string | null, text: string): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/report`, { model, text });
  }

  signReport(id: number): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/report/sign`, {});
  }

  saveSupplies(id: number, quantities: Record<number, number>): Observable<Surgery> {
    return this.http.put<Surgery>(`${this.op(id)}/supplies`, { quantities });
  }

  sendSupplies(id: number): Observable<Surgery> {
    return this.http.post<Surgery>(`${this.op(id)}/supplies/send`, {});
  }
}
