import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { NursePatient, NurseTasksResponse, SyncConflictView, Transmission, VitalsHistory } from './nursing.model';

@Injectable({ providedIn: 'root' })
export class NursingService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  tasks(): Observable<NurseTasksResponse> {
    return this.http.get<NurseTasksResponse>(`${this.api}/nurse/tasks`);
  }

  patients(): Observable<NursePatient[]> {
    return this.http.get<NursePatient[]>(`${this.api}/nurse/patients`);
  }

  /** Bandeau d'un patient, qu'il ait ou non un soin aujourd'hui. */
  patient(code: string): Observable<NursePatient> {
    return this.http.get<NursePatient>(`${this.api}/nurse/patients/${encodeURIComponent(code)}`);
  }

  transmissions(): Observable<Transmission[]> {
    return this.http.get<Transmission[]>(`${this.api}/nurse/transmissions`);
  }

  vitals(code: string): Observable<VitalsHistory> {
    return this.http.get<VitalsHistory>(`${this.api}/patients/${encodeURIComponent(code)}/vitals`);
  }

  conflicts(): Observable<SyncConflictView[]> {
    return this.http.get<SyncConflictView[]>(`${this.api}/sync-conflicts`);
  }

  resolveConflict(id: number, keep: 'local' | 'server'): Observable<SyncConflictView> {
    return this.http.post<SyncConflictView>(`${this.api}/sync-conflicts/${id}/resolve`, { keep });
  }

  /** Envoi d'une saisie, en ligne ou en rejeu de la file : même route, même corps, `client_uuid` pour l'idempotence. */
  post<T>(url: string, body: Record<string, unknown>): Observable<T> {
    return this.http.post<T>(`${this.api}${url}`, body);
  }
}
