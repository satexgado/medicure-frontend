import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { ErBoard, ErMatch, ErOptions, ErVisitView, Registration } from './er.model';

@Injectable({ providedIn: 'root' })
export class ErService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/er`;

  board(): Observable<ErBoard> {
    return this.http.get<ErBoard>(`${this.api}/board`);
  }

  options(): Observable<ErOptions> {
    return this.http.get<ErOptions>(`${this.api}/options`);
  }

  visit(id: number): Observable<ErVisitView> {
    return this.http.get<ErVisitView>(`${this.api}/visits/${id}`);
  }

  matches(q: string): Observable<ErMatch[]> {
    return this.http.get<ErMatch[]>(`${this.api}/matches`, { params: new HttpParams().set('q', q) });
  }

  register(body: Registration): Observable<ErVisitView> {
    return this.http.post<ErVisitView>(`${this.api}/visits`, body);
  }

  triage(id: number, level: number, box: string | null, vitals: Record<string, string>): Observable<ErVisitView> {
    return this.http.put<ErVisitView>(`${this.api}/visits/${id}/triage`, { level, box, vitals });
  }

  act(id: number, label: string): Observable<ErVisitView> {
    return this.http.post<ErVisitView>(`${this.api}/visits/${id}/acts`, { label });
  }

  lab(id: number, label: string): Observable<ErVisitView> {
    return this.http.post<ErVisitView>(`${this.api}/visits/${id}/labs`, { label });
  }

  link(id: number, patient: string): Observable<ErVisitView> {
    return this.http.put<ErVisitView>(`${this.api}/visits/${id}/identity`, { patient });
  }

  newDossier(id: number): Observable<ErVisitView> {
    return this.http.put<ErVisitView>(`${this.api}/visits/${id}/identity`, { new: true });
  }

  notes(id: number, practitionerId: number | null, observations: string | null): Observable<ErVisitView> {
    return this.http.put<ErVisitView>(`${this.api}/visits/${id}/notes`, { practitioner_id: practitionerId, observations });
  }

  orient(id: number, orientation: string): Observable<ErVisitView> {
    return this.http.post<ErVisitView>(`${this.api}/visits/${id}/orientation`, { orientation });
  }
}
