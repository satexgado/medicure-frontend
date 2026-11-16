import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { DeskCompanion, DuplicateReport, MergePicks, Paginated, Patient, PatientAppointment, PatientForm } from './patient.model';

@Injectable({ providedIn: 'root' })
export class PatientsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/patients`;

  /** Nombre de doublons signalés en attente (pastille du menu « Doublons à fusionner »). */
  readonly pendingDuplicates = signal(0);

  refreshPendingDuplicates(): void {
    this.duplicateReports().subscribe({ next: (r) => this.pendingDuplicates.set(r.length), error: () => undefined });
  }

  search(q: string, page = 1, perPage = 25): Observable<Paginated<Patient>> {
    let params = new HttpParams().set('page', page).set('per_page', perPage);
    if (q.trim()) params = params.set('q', q.trim());
    return this.http.get<Paginated<Patient>>(this.base, { params });
  }

  nextCode(): Observable<{ code: string }> {
    return this.http.get<{ code: string }>(`${this.base}/next-code`);
  }

  /** Doublons possibles pendant la saisie (liste simple, sans enveloppe `data`). */
  duplicates(nom: string, prenoms: string, telephone: string): Observable<Patient[]> {
    const params = new HttpParams().set('nom', nom).set('prenoms', prenoms).set('telephone', telephone);
    return this.http.get<Patient[]>(`${this.base}/duplicates`, { params });
  }

  create(form: PatientForm): Observable<Patient> {
    return this.http.post<Patient>(this.base, form);
  }

  /** Corrige la fiche administrative (identité, contact, couverture) : tracé côté serveur. */
  update(code: string, form: PatientForm): Observable<Patient> {
    return this.http.put<Patient>(`${this.base}/${encodeURIComponent(code)}`, form);
  }

  get(code: string): Observable<Patient> {
    return this.http.get<Patient>(`${this.base}/${encodeURIComponent(code)}`);
  }

  /** Rendez-vous du patient (exige les droits dossier administratif ET agenda). */
  appointments(code: string): Observable<PatientAppointment[]> {
    return this.http.get<PatientAppointment[]>(`${this.base}/${encodeURIComponent(code)}/appointments`);
  }

  duplicateReports(): Observable<DuplicateReport[]> {
    return this.http.get<DuplicateReport[]>(`${this.base}/duplicate-reports`);
  }

  merge(kept: string, merged: string, picks: MergePicks): Observable<Patient> {
    return this.http.post<Patient>(`${this.base}/merge`, { kept, merged, picks });
  }

  /** Identité vue au guichet : lève la mention « à vérifier » d'un dossier ouvert depuis le portail. */
  /** Code d'activation du portail, remis au patient en main propre (montré une seule fois). */
  portalActivationCode(code: string): Observable<{ code: string; valid_hours: number }> {
    return this.http.post<{ code: string; valid_hours: number }>(`${this.base}/${encodeURIComponent(code)}/portal-activation-code`, {});
  }

  /** Mot de passe oublié du patient : code à usage unique remis au guichet, après contrôle de la pièce d'identité. */
  portalResetCode(code: string): Observable<{ code: string; valid_hours: number }> {
    return this.http.post<{ code: string; valid_hours: number }>(`${this.base}/${encodeURIComponent(code)}/portal-reset-code`, {});
  }

  /** Accompagnants invités par le patient depuis son portail (aucun code d'accès dans la réponse). */
  companions(code: string): Observable<DeskCompanion[]> {
    return this.http.get<DeskCompanion[]>(`${this.base}/${encodeURIComponent(code)}/companions`);
  }

  /** Confirme un accompagnant au guichet : le code d'accès (72 h) n'est montré qu'ici, une seule fois. */
  confirmCompanion(code: string, id: number): Observable<{ id: number; status: string; access_code: string; phone: string | null }> {
    return this.http.post<{ id: number; status: string; access_code: string; phone: string | null }>(`${this.base}/${encodeURIComponent(code)}/companions/${id}/confirm`, {});
  }

  verifyIdentity(code: string): Observable<Patient> {
    return this.http.post<Patient>(`${this.base}/${encodeURIComponent(code)}/verify-identity`, {});
  }

  /** PDF imprimable (fiche patient ou document d'admission). */
  pdf(code: string, kind: 'fiche' | 'admission'): Observable<Blob> {
    return this.http.get(`${this.base}/${encodeURIComponent(code)}/${kind}.pdf`, { responseType: 'blob' });
  }
}
