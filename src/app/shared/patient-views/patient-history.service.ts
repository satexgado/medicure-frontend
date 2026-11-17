import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HistoryFamily, HistoryPage } from './patient-history.model';

/** Lecture de l'historique transversal d'un patient (page par page, famille facultative). Rien n'est gardé en mémoire : des données de santé. */
@Injectable({ providedIn: 'root' })
export class PatientHistoryService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/patients`;

  page(code: string, opts: { family?: HistoryFamily | null; before?: string | null; limit?: number } = {}): Observable<HistoryPage> {
    let params = new HttpParams();
    if (opts.family) params = params.set('family', opts.family);
    if (opts.before) params = params.set('before', opts.before);
    if (opts.limit) params = params.set('limit', opts.limit);
    return this.http.get<HistoryPage>(`${this.base}/${encodeURIComponent(code)}/history`, { params });
  }
}
