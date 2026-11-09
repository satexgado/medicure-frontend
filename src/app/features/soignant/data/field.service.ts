import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { FieldTour, FieldVisit } from './field.model';

@Injectable({ providedIn: 'root' })
export class FieldService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/field`;

  tour(): Observable<FieldTour> {
    return this.http.get<FieldTour>(`${this.api}/tour`);
  }

  post<T = FieldVisit>(url: string, body: Record<string, unknown>): Observable<T> {
    return this.http.post<T>(`${environment.apiUrl}${url}`, body);
  }
}
