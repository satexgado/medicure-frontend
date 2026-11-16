import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  PortalDevice, BookingDay, PortalAppointment, PortalDoctor, PortalHome, PortalInfo, PortalNotification, PortalOptions, PortalProfile, PortalUser, SignupForm, Specialty,
} from './portal.model';
import { BillDetail, BillItem, PortalDocument, PortalFamily, PortalImagingItem, PortalResult, PortalResultItem, PortalSummary, PortalVisit } from './portal-v2.model';

/** Session du patient (garde « portal » côté serveur, distincte de celle du personnel) et appels du portail. */
@Injectable({ providedIn: 'root' })
export class PortalService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = `${environment.apiUrl}/portal`;

  private readonly _user = signal<PortalUser | null>(null);
  private readonly _ready = signal(false);
  readonly user = this._user.asReadonly();
  private readonly _locked = signal(false);
  readonly locked = this._locked.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  /** Pastille de la cloche, mise à jour par l'accueil et l'écran des notifications. */
  readonly unread = signal(0);

  async bootstrap(): Promise<void> {
    if (this._ready()) return;
    try {
      this.open(await firstValueFrom(this.http.get<PortalUser>(`${this.api}/me`)));
    } catch {
      this._user.set(null);
    } finally {
      this._ready.set(true);
    }
  }

  async login(phone: string, password: string, rememberDevice = false): Promise<void> {
    await firstValueFrom(this.http.get('/sanctum/csrf-cookie'));
    this.open(await firstValueFrom(this.http.post<PortalUser>(`${this.api}/login`, { phone, password, remember_device: rememberDevice })));
  }

  private open(user: PortalUser | null): void {
    this._user.set(user);
    this._locked.set(!!user?.locked);
  }

  /** Appelé par l'intercepteur sur une réponse 423 : session verrouillée par l'inactivité (appareil enregistré). */
  markLocked(): void {
    if (this._user()) this._locked.set(true);
  }

  lock(): void {
    this._locked.set(true);
  }

  async unlock(password: string): Promise<void> {
    this.open(await firstValueFrom(this.http.post<PortalUser>(`${this.api}/unlock`, { password })));
  }

  /** Mot de passe oublié : code remis au guichet, puis nouveau mot de passe (pas de courrier). */
  async resetPassword(phone: string, code: string, password: string): Promise<void> {
    await firstValueFrom(this.http.get('/sanctum/csrf-cookie'));
    await firstValueFrom(this.http.post(`${this.api}/password/reset`, { phone, code, password }));
  }

  devices(): Promise<PortalDevice[]> {
    return firstValueFrom(this.http.get<PortalDevice[]>(`${this.api}/devices`));
  }

  revokeDevice(id: number): Promise<PortalDevice[]> {
    return firstValueFrom(this.http.delete<PortalDevice[]>(`${this.api}/devices/${id}`));
  }

  async revokeAllDevices(): Promise<void> {
    await firstValueFrom(this.http.delete(`${this.api}/devices`));
  }

  /** Un accompagnant active son accès avec le code remis au guichet, puis est connecté. */
  async activateCompanion(phone: string, code: string, password: string): Promise<void> {
    await firstValueFrom(this.http.get('/sanctum/csrf-cookie'));
    this._user.set(await firstValueFrom(this.http.post<PortalUser>(`${this.api}/companion/activate`, { phone, code, password })));
  }

  async register(form: SignupForm): Promise<void> {
    await firstValueFrom(this.http.get('/sanctum/csrf-cookie'));
    this._user.set(await firstValueFrom(this.http.post<PortalUser>(`${this.api}/register`, form)));
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${this.api}/logout`, {}));
    } catch {
      // Session déjà expirée : on nettoie quand même.
    }
    this._user.set(null);
    await this.router.navigate(['/portail/connexion']);
  }

  /** Appelé par l'intercepteur quand une route du portail répond 401. */
  handleSessionLost(): void {
    if (this._user()) {
      this._user.set(null);
      void this.router.navigate(['/portail/connexion']);
    }
  }

  options(): Observable<PortalOptions> {
    return this.http.get<PortalOptions>(`${this.api}/options`);
  }

  home(): Observable<PortalHome> {
    return this.http.get<PortalHome>(`${this.api}/home`);
  }

  /** « Ma visite aujourd’hui » : le parcours du jour du patient du compte. */
  visit(): Observable<PortalVisit> {
    return this.http.get<PortalVisit>(`${this.api}/visit`);
  }

  specialties(): Observable<Specialty[]> {
    return this.http.get<Specialty[]>(`${this.api}/specialties`);
  }

  doctors(specialty: string): Observable<PortalDoctor[]> {
    return this.http.get<PortalDoctor[]>(`${this.api}/practitioners`, { params: new HttpParams().set('specialty', specialty) });
  }

  firstAvailable(): Observable<{ practitioner: PortalDoctor; date: string; time: string }> {
    return this.http.get<{ practitioner: PortalDoctor; date: string; time: string }>(`${this.api}/first-available`);
  }

  days(practitionerId: number): Observable<BookingDay[]> {
    return this.http.get<BookingDay[]>(`${this.api}/days`, { params: new HttpParams().set('practitioner_id', practitionerId) });
  }

  slots(practitionerId: number, date: string): Observable<string[]> {
    return this.http.get<string[]>(`${this.api}/slots`, { params: new HttpParams().set('practitioner_id', practitionerId).set('date', date) });
  }

  book(practitionerId: number, date: string, time: string): Observable<PortalAppointment> {
    return this.http.post<PortalAppointment>(`${this.api}/appointments`, { practitioner_id: practitionerId, date, time });
  }

  appointments(tab: 'up' | 'past'): Observable<PortalAppointment[]> {
    return this.http.get<PortalAppointment[]>(`${this.api}/appointments`, { params: new HttpParams().set('tab', tab) });
  }

  cancel(id: number): Observable<PortalAppointment> {
    return this.http.post<PortalAppointment>(`${this.api}/appointments/${id}/cancel`, {});
  }

  reschedule(id: number, date: string, time: string): Observable<PortalAppointment> {
    return this.http.put<PortalAppointment>(`${this.api}/appointments/${id}`, { date, time });
  }

  homeVisit(body: { motif: string; address: string; landmark: string; gps: boolean }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/home-visits`, body);
  }

  /** Zone et forfait annoncés pour une adresse (même règle que la coordination). */
  homeVisitEstimate(address: string): Observable<{ zone: string | null; fee: number | null; delay: string | null; manual: boolean }> {
    return this.http.get<{ zone: string | null; fee: number | null; delay: string | null; manual: boolean }>(`${this.api}/home-visits/estimate`, { params: { address } });
  }

  profile(): Observable<PortalProfile> {
    return this.http.get<PortalProfile>(`${this.api}/profile`);
  }

  addRelative(body: { prenom: string; date_naissance: string; relation: string }): Observable<PortalProfile> {
    return this.http.post<PortalProfile>(`${this.api}/relatives`, body);
  }

  notifications(): Observable<PortalNotification[]> {
    return this.http.get<PortalNotification[]>(`${this.api}/notifications`);
  }

  info(): Observable<PortalInfo> {
    return this.http.get<PortalInfo>(`${this.api}/info`);
  }

  // ---- Partie 2 : résultats, documents, factures, proches ----

  summary(): Observable<PortalSummary> {
    return this.http.get<PortalSummary>(`${this.api}/summary`);
  }

  activate(code: string): Observable<{ activated: boolean }> {
    return this.http.post<{ activated: boolean }>(`${this.api}/activate`, { code });
  }

  imaging(): Observable<PortalImagingItem[]> {
    return this.http.get<PortalImagingItem[]>(`${this.api}/imaging`);
  }

  results(): Observable<PortalResultItem[]> {
    return this.http.get<PortalResultItem[]>(`${this.api}/results`);
  }

  result(id: string): Observable<PortalResult> {
    return this.http.get<PortalResult>(`${this.api}/results/${encodeURIComponent(id)}`);
  }

  resultPdf(id: string): Observable<Blob> {
    return this.http.get(`${this.api}/results/${encodeURIComponent(id)}/pdf`, { responseType: 'blob' });
  }

  documents(): Observable<PortalDocument[]> {
    return this.http.get<PortalDocument[]>(`${this.api}/documents`);
  }

  documentPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.api}/documents/${id}/pdf`, { responseType: 'blob' });
  }

  bills(): Observable<BillItem[]> {
    return this.http.get<BillItem[]>(`${this.api}/bills`);
  }

  bill(id: string): Observable<BillDetail> {
    return this.http.get<BillDetail>(`${this.api}/bills/${encodeURIComponent(id)}`);
  }

  pay(id: string, mode: string, phone: string): Observable<BillDetail> {
    return this.http.post<BillDetail>(`${this.api}/bills/${encodeURIComponent(id)}/pay`, { mode, phone });
  }

  family(): Observable<PortalFamily> {
    return this.http.get<PortalFamily>(`${this.api}/family`);
  }

  invite(body: { name: string; relation: string; phone: string; appointments: boolean; bills: boolean }): Observable<PortalFamily> {
    return this.http.post<PortalFamily>(`${this.api}/companions`, body);
  }

  removeCompanion(id: number): Observable<PortalFamily> {
    return this.http.delete<PortalFamily>(`${this.api}/companions/${id}`);
  }

  /** Enregistre un fichier reçu du serveur sur l'appareil du patient. */
  save(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }
}
