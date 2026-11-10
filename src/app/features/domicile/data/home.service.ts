import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { HomeStaff, HomeZone, TourSlot, VisitQueue, VisitRow } from './home.model';

export interface ZoneBody {
  name: string;
  neighborhoods: string;
  fee: number;
  delay_label: string;
  manual_validation: boolean;
}

@Injectable({ providedIn: 'root' })
export class HomeCareService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/home`;

  /** Pastilles du menu : demandes nouvelles et demandes hors zone à valider. */
  readonly counts = signal<{ new: number; to_validate: number; first?: { new: string | null; to_validate: string | null } }>({ new: 0, to_validate: 0 });

  refreshCounts(): void {
    this.http.get<{ new: number; to_validate: number; first?: { new: string | null; to_validate: string | null } }>(`${this.api}/counts`).subscribe({ next: (c) => this.counts.set(c), error: () => undefined });
  }

  queue(): Observable<VisitQueue> {
    return this.http.get<VisitQueue>(`${this.api}/requests`);
  }

  zones(): Observable<HomeZone[]> {
    return this.http.get<HomeZone[]>(`${this.api}/zones`);
  }

  staff(): Observable<{ staff: HomeStaff[]; slots: TourSlot[] }> {
    return this.http.get<{ staff: HomeStaff[]; slots: TourSlot[] }>(`${this.api}/staff`);
  }

  assign(id: number, staffId: number, order: number[]): Observable<VisitRow> {
    return this.http.post<VisitRow>(`${this.api}/requests/${id}/assign`, { staff_id: staffId, order });
  }

  accept(id: number, fee: number): Observable<VisitRow> {
    return this.http.post<VisitRow>(`${this.api}/requests/${id}/accept`, { fee });
  }

  refuse(id: number, reason: string): Observable<VisitRow> {
    return this.http.post<VisitRow>(`${this.api}/requests/${id}/refuse`, { reason });
  }

  call(id: number): Observable<{ logged: boolean }> {
    return this.http.post<{ logged: boolean }>(`${this.api}/requests/${id}/call`, {});
  }

  updateZone(id: number, body: ZoneBody): Observable<HomeZone> {
    return this.http.put<HomeZone>(`${this.api}/zones/${id}`, body);
  }

  addZone(name: string): Observable<HomeZone> {
    return this.http.post<HomeZone>(`${this.api}/zones`, { name });
  }
}
