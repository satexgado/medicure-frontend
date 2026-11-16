import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  CareTaskRow, Cim10, Consultation, ConsultationPatch, DoctorAlerts, DoctorDay, Drug, LabGroup, MedicalFile, PlanItem, PlanPayload,
} from './medical.model';

@Injectable({ providedIn: 'root' })
export class MedicalService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  /** Pastilles du menu : résultats critiques non pris en compte, soins en retard. */
  readonly pendingCritical = signal(0);
  readonly lateCare = signal(0);
  /** Premier élément des pastilles pour l'accueil : nom et horaire seulement (aucune valeur de résultat). */
  readonly firstCritical = signal<string | null>(null);
  readonly firstLateCare = signal<string | null>(null);

  // ---- Espace médecin ----
  day(): Observable<DoctorDay> {
    return this.http.get<DoctorDay>(`${this.api}/doctor/day`);
  }

  callNext(): Observable<{ appointment_id: number; patient: { code: string; nom_complet: string }; room: string | null; ticket: string | null }> {
    return this.http.post<{ appointment_id: number; patient: { code: string; nom_complet: string }; room: string | null; ticket: string | null }>(`${this.api}/doctor/call-next`, {});
  }

  alerts(): Observable<DoctorAlerts> {
    return this.http.get<DoctorAlerts>(`${this.api}/doctor/alerts`);
  }

  acknowledge(id: number): Observable<{ id: number; acknowledged_at: string }> {
    return this.http.post<{ id: number; acknowledged_at: string }>(`${this.api}/critical-results/${id}/acknowledge`, {});
  }

  careTasks(): Observable<CareTaskRow[]> {
    return this.http.get<CareTaskRow[]>(`${this.api}/doctor/care-tasks`);
  }

  refreshCounts(): void {
    this.alerts().subscribe({
      next: (a) => {
        this.pendingCritical.set(a.pending_critical);
        this.lateCare.set(a.late_care_count);
        const c = a.critical.find((x) => !x.acknowledged_at);
        this.firstCritical.set(c ? `${c.patient.nom_complet} · ${c.test} · ${c.validated_at}` : null);
        this.firstLateCare.set(a.late_care ? `${a.late_care.patient} · prévu à ${a.late_care.scheduled}` : null);
      },
      error: () => undefined,
    });
  }

  // ---- Dossier ----
  medicalFile(code: string, kind?: string): Observable<MedicalFile> {
    let params = new HttpParams();
    if (kind) params = params.set('kind', kind);
    return this.http.get<MedicalFile>(`${this.api}/patients/${encodeURIComponent(code)}/medical`, { params });
  }

  cim10(q: string): Observable<Cim10[]> {
    return this.http.get<Cim10[]>(`${this.api}/cim10`, { params: new HttpParams().set('q', q) });
  }

  drugs(): Observable<Drug[]> {
    return this.http.get<Drug[]>(`${this.api}/drugs`);
  }

  labTests(): Observable<LabGroup[]> {
    return this.http.get<LabGroup[]>(`${this.api}/lab-tests`);
  }

  // ---- Consultation ----
  start(code: string, appointmentId?: number): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/patients/${encodeURIComponent(code)}/consultations`, appointmentId ? { appointment_id: appointmentId } : {});
  }

  consultation(id: number, range = 24): Observable<Consultation> {
    return this.http.get<Consultation>(`${this.api}/consultations/${id}`, { params: new HttpParams().set('range', range) });
  }

  update(id: number, patch: ConsultationPatch): Observable<Consultation> {
    return this.http.put<Consultation>(`${this.api}/consultations/${id}`, patch);
  }

  close(id: number): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/consultations/${id}/close`, {});
  }

  saveDocument(id: number, type: string, recipient: string, body: string): Observable<Consultation> {
    return this.http.put<Consultation>(`${this.api}/consultations/${id}/documents/${encodeURIComponent(type)}`, { recipient, body });
  }

  // ---- Ordonnance ----
  addLine(id: number, drugId: number): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/consultations/${id}/prescription/lines`, { drug_id: drugId });
  }

  updateLine(lineId: number, posologie: string): Observable<Consultation> {
    return this.http.put<Consultation>(`${this.api}/prescription-lines/${lineId}`, { posologie });
  }

  removeLine(lineId: number): Observable<Consultation> {
    return this.http.delete<Consultation>(`${this.api}/prescription-lines/${lineId}`);
  }

  overrideAllergy(lineId: number, reason: string): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/prescription-lines/${lineId}/override`, { reason });
  }

  validatePrescription(id: number): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/consultations/${id}/prescription/validate`, {});
  }

  prescriptionPdf(id: number): Observable<Blob> {
    return this.http.get(`${this.api}/consultations/${id}/prescription.pdf`, { responseType: 'blob' });
  }

  // ---- Analyses ----
  syncLab(id: number, tests: string[], urgent: boolean, clinicalInfo?: string): Observable<Consultation> {
    return this.http.put<Consultation>(`${this.api}/consultations/${id}/lab-request`, { tests, urgent, clinical_info: clinicalInfo ?? null });
  }

  // ---- Plan de soins ----
  carePlan(id: number, range: number): Observable<{ range: number; base: string; items: PlanItem[] }> {
    return this.http.get<{ range: number; base: string; items: PlanItem[] }>(`${this.api}/consultations/${id}/care-plan`, { params: new HttpParams().set('range', range) });
  }

  addConsigne(id: number, payload: PlanPayload): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/consultations/${id}/care-plan`, payload);
  }

  stopConsigne(itemId: number, reason: string): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/care-plan-items/${itemId}/stop`, { reason });
  }

  modifyConsigne(itemId: number, body: { mode: string; every_hours: number | null; at_time: string | null; reason: string }): Observable<Consultation> {
    return this.http.post<Consultation>(`${this.api}/care-plan-items/${itemId}/modify`, body);
  }
}
