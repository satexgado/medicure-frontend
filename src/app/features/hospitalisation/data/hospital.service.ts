import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Admissible, AdmissionBody, ClinicalRow, HospitalPlan, StayView } from './hospital.model';

@Injectable({ providedIn: 'root' })
export class HospitalService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/hospital`;

  plan(): Observable<HospitalPlan> {
    return this.http.get<HospitalPlan>(`${this.api}/plan`);
  }

  admissible(q: string): Observable<Admissible[]> {
    return this.http.get<Admissible[]>(`${this.api}/admissible`, { params: new HttpParams().set('q', q) });
  }

  stay(id: number): Observable<StayView> {
    return this.http.get<StayView>(`${this.api}/stays/${id}`);
  }

  /** Ouvre (ou retrouve) la consultation de séjour du médecin responsable, où se prescrit pendant l'hospitalisation. */
  stayConsultation(id: number): Observable<{ consultation_id: number; patient_code: string }> {
    return this.http.post<{ consultation_id: number; patient_code: string }>(`${this.api}/stays/${id}/consultation`, {});
  }

  clinical(id: number, tab: string): Observable<ClinicalRow[]> {
    return this.http.get<ClinicalRow[]>(`${this.api}/stays/${id}/clinical/${tab}`);
  }

  admit(body: AdmissionBody): Observable<{ stay: StayView; plan: HospitalPlan }> {
    return this.http.post<{ stay: StayView; plan: HospitalPlan }>(`${this.api}/admissions`, body);
  }

  transfer(id: number, toBedId: number, reason: string): Observable<{ stay: StayView; plan: HospitalPlan }> {
    return this.http.post<{ stay: StayView; plan: HospitalPlan }>(`${this.api}/stays/${id}/transfer`, { to_bed_id: toBedId, reason });
  }

  bedReady(id: number): Observable<HospitalPlan> {
    return this.http.post<HospitalPlan>(`${this.api}/beds/${id}/state`, { action: 'ready' });
  }

  bedBlock(id: number, reason: string): Observable<HospitalPlan> {
    return this.http.post<HospitalPlan>(`${this.api}/beds/${id}/state`, { action: 'block', reason });
  }

  bedUnblock(id: number): Observable<HospitalPlan> {
    return this.http.post<HospitalPlan>(`${this.api}/beds/${id}/state`, { action: 'unblock' });
  }

  step(id: number, step: string, value: string | null): Observable<StayView> {
    return this.http.put<StayView>(`${this.api}/stays/${id}/steps/${step}`, { value });
  }

  requestValidation(id: number): Observable<{ notified: number }> {
    return this.http.post<{ notified: number }>(`${this.api}/stays/${id}/request-validation`, {});
  }

  discharge(id: number): Observable<{ stay: StayView; plan: HospitalPlan }> {
    return this.http.post<{ stay: StayView; plan: HospitalPlan }>(`${this.api}/stays/${id}/discharge`, {});
  }
}
