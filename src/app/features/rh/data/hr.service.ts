import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AbsenceBody, AbsenceRow, MyAbsence, CredentialBlock, FeeReport, HrOptions, Planning, ShiftCode, StaffBody, StaffRow } from './hr.model';

@Injectable({ providedIn: 'root' })
export class HrService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/hr`;

  options(): Observable<HrOptions> {
    return this.http.get<HrOptions>(`${this.api}/options`);
  }

  staff(): Observable<StaffRow[]> {
    return this.http.get<StaffRow[]>(`${this.api}/staff`);
  }

  createStaff(body: StaffBody): Observable<StaffRow[]> {
    return this.http.post<StaffRow[]>(`${this.api}/staff`, body);
  }

  addCredential(staffId: number, label: string, validUntil: string | null, blocks: CredentialBlock): Observable<StaffRow[]> {
    return this.http.post<StaffRow[]>(`${this.api}/staff/${staffId}/credentials`, { label, valid_until: validUntil, blocks });
  }

  renewCredential(id: number, validUntil: string | null): Observable<StaffRow[]> {
    return this.http.put<StaffRow[]>(`${this.api}/credentials/${id}`, { valid_until: validUntil });
  }

  planning(month: string): Observable<Planning> {
    return this.http.get<Planning>(`${this.api}/planning`, { params: new HttpParams().set('month', month) });
  }

  setShift(staffId: number, day: string, code: ShiftCode): Observable<Planning> {
    return this.http.put<Planning>(`${this.api}/shifts`, { staff_id: staffId, day, code });
  }

  publish(month: string): Observable<Planning> {
    return this.http.post<Planning>(`${this.api}/planning/publish`, {}, { params: new HttpParams().set('month', month) });
  }

  absences(): Observable<AbsenceRow[]> {
    return this.http.get<AbsenceRow[]>(`${this.api}/absences`);
  }

  requestAbsence(body: AbsenceBody): Observable<AbsenceRow[]> {
    return this.http.post<AbsenceRow[]>(`${this.api}/absences`, body);
  }

  myAbsenceTypes(): Observable<string[]> {
    return this.http.get<string[]>(`${this.api}/my-absence-types`);
  }

  myAbsences(): Observable<MyAbsence[]> {
    return this.http.get<MyAbsence[]>(`${this.api}/my-absences`);
  }

  requestMine(type: string, startsOn: string, endsOn: string): Observable<MyAbsence[]> {
    return this.http.post<MyAbsence[]>(`${this.api}/my-absences`, { type, starts_on: startsOn, ends_on: endsOn });
  }

  decide(id: number, accept: boolean): Observable<AbsenceRow[]> {
    return this.http.post<AbsenceRow[]>(`${this.api}/absences/${id}/${accept ? 'accept' : 'refuse'}`, {});
  }

  fees(month: string): Observable<FeeReport> {
    return this.http.get<FeeReport>(`${this.api}/fees`, { params: new HttpParams().set('month', month) });
  }

  setPercent(staffId: number, month: string, percent: number): Observable<FeeReport> {
    return this.http.put<FeeReport>(`${this.api}/staff/${staffId}/fee-percent`, { percent }, { params: new HttpParams().set('month', month) });
  }

  exportFees(month: string): Observable<Blob> {
    return this.http.get(`${this.api}/fees/export`, { params: new HttpParams().set('month', month), responseType: 'blob' });
  }
}

/** Mois « AAAA-MM » décalé de n mois. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
