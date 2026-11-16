import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  AgendaOptions, AgendaResponse, Appointment, Availability, BookingPayload, CallBack, FreedSlot, Practitioner, WaitingEntry,
} from './agenda.model';

@Injectable({ providedIn: 'root' })
export class AgendaService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Pastilles du menu : liste d'attente et appels à passer. */
  readonly waitingCount = signal(0);
  /** Premier élément de chaque pastille (nom, heure) pour l'accueil. */
  readonly firstToConfirm = signal<string | null>(null);
  readonly firstWaiting = signal<string | null>(null);
  readonly firstCallback = signal<string | null>(null);
  readonly callbackCount = signal(0);

  options(): Observable<AgendaOptions> {
    return this.http.get<AgendaOptions>(`${this.api}/agenda/options`);
  }

  practitioners(): Observable<Practitioner[]> {
    return this.http.get<Practitioner[]>(`${this.api}/practitioners`);
  }

  agenda(from: string, to: string, practitionerId?: number): Observable<AgendaResponse> {
    let params = new HttpParams().set('from', from).set('to', to);
    if (practitionerId) params = params.set('practitioner_id', practitionerId);
    return this.http.get<AgendaResponse>(`${this.api}/agenda`, { params });
  }

  availability(practitionerId: number, date: string, duration: number, time?: string, exclude?: number): Observable<Availability> {
    let params = new HttpParams().set('practitioner_id', practitionerId).set('date', date).set('duration', duration);
    if (time) params = params.set('time', time);
    if (exclude) params = params.set('exclude', exclude);
    return this.http.get<Availability>(`${this.api}/appointments/availability`, { params });
  }

  book(payload: BookingPayload): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments`, payload);
  }

  reschedule(id: number, body: { practitioner_id: number; date: string; time: string; duration: number; reason?: string }): Observable<Appointment> {
    return this.http.put<Appointment>(`${this.api}/appointments/${id}`, body);
  }

  cancel(id: number, reason: string): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments/${id}/cancel`, { reason });
  }

  /** `confirm` : le secrétariat a lu l'avertissement (patient déjà au bloc, en salle de naissance ou hospitalisé) et maintient l'arrivée. */
  arrive(id: number, confirm = false): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments/${id}/arrive`, confirm ? { confirm: true } : {});
  }

  confirm(id: number): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments/${id}/confirm`, {});
  }

  absent(id: number): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments/${id}/absent`, {});
  }

  togglePriority(id: number): Observable<Appointment> {
    return this.http.post<Appointment>(`${this.api}/appointments/${id}/priority`, {});
  }

  waitingList(): Observable<{ entries: WaitingEntry[]; freed: FreedSlot[] }> {
    return this.http.get<{ entries: WaitingEntry[]; freed: FreedSlot[] }>(`${this.api}/waiting-list`);
  }

  removeWaiting(id: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/waiting-list/${id}`);
  }

  dismissFreed(id: number): Observable<void> {
    return this.http.post<void>(`${this.api}/freed-slots/${id}/dismiss`, {});
  }

  callBacks(): Observable<CallBack[]> {
    return this.http.get<CallBack[]>(`${this.api}/call-backs`);
  }

  callBackDone(id: number): Observable<{ id: number; done: boolean; done_at: string }> {
    return this.http.post<{ id: number; done: boolean; done_at: string }>(`${this.api}/call-backs/${id}/done`, {});
  }

  /** Demandes de rendez-vous du portail encore à confirmer (pastille de « Ma journée »). */
  readonly toConfirmCount = signal(0);

  toConfirm(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${this.api}/appointments/to-confirm`);
  }

  /** Recalcule les pastilles du menu (liste d'attente, appels en attente, demandes à confirmer). */
  refreshCounts(): void {
    this.toConfirm().subscribe({
      next: (r) => {
        this.toConfirmCount.set(r.length);
        this.firstToConfirm.set(r[0] ? `${r[0].patient.nom_complet} · ${r[0].start}` : null);
      },
      error: () => undefined,
    });
    this.waitingList().subscribe({
      next: (r) => {
        this.waitingCount.set(r.entries.length);
        this.firstWaiting.set(r.entries[0] ? `${r.entries[0].patient.nom_complet} · ${r.entries[0].want}` : null);
      },
      error: () => undefined,
    });
    this.callBacks().subscribe({
      next: (r) => {
        const open = r.filter((c) => !c.done);
        this.callbackCount.set(open.length);
        this.firstCallback.set(open[0] ? `${open[0].patient.nom_complet} · ${open[0].what}` : null);
      },
      error: () => undefined,
    });
  }
}
