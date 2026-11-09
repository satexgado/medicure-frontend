import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Board, DeclareBody, DeclareResult, IncidentStatus, IncidentView, Indicators, QualityOptions } from './quality.model';

@Injectable({ providedIn: 'root' })
export class QualityService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/quality`;

  options(): Observable<QualityOptions> {
    return this.http.get<QualityOptions>(`${this.api}/options`);
  }

  declare(body: DeclareBody): Observable<DeclareResult> {
    return this.http.post<DeclareResult>(`${this.api}/incidents`, body);
  }

  board(): Observable<Board> {
    return this.http.get<Board>(`${this.api}/board`);
  }

  incident(id: number): Observable<IncidentView> {
    return this.http.get<IncidentView>(`${this.api}/incidents/${id}`);
  }

  setCause(id: number, cause: string): Observable<IncidentView> {
    return this.http.put<IncidentView>(`${this.api}/incidents/${id}/cause`, { cause });
  }

  owners(): Observable<{ id: number; name: string }[]> {
    return this.http.get<{ id: number; name: string }[]>(`${this.api}/owners`);
  }

  addAction(id: number, label: string, ownerUserId: number | null, dueOn: string | null): Observable<IncidentView> {
    return this.http.post<IncidentView>(`${this.api}/incidents/${id}/actions`, { label, owner_user_id: ownerUserId, due_on: dueOn });
  }

  setProgress(actionId: number, progress: number): Observable<IncidentView> {
    return this.http.put<IncidentView>(`${this.api}/actions/${actionId}`, { progress });
  }

  setStatus(id: number, status: IncidentStatus): Observable<IncidentView> {
    return this.http.put<IncidentView>(`${this.api}/incidents/${id}/status`, { status });
  }

  indicators(year: number): Observable<Indicators> {
    return this.http.get<Indicators>(`${this.api}/indicators`, { params: new HttpParams().set('year', year) });
  }
}
