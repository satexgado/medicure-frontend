import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminUser, AuditFilters, AuditRow, Page, RoleView, SettingsData, UserForm, UsersResponse, RuleRow } from './admin.model';

@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  users(status: 'actifs' | 'desactives' | 'tous'): Observable<UsersResponse> {
    return this.http.get<UsersResponse>(`${this.api}/admin/users`, { params: new HttpParams().set('status', status) });
  }

  createUser(form: UserForm): Observable<{ user: AdminUser; temporary_password: string }> {
    return this.http.post<{ user: AdminUser; temporary_password: string }>(`${this.api}/admin/users`, form);
  }

  updateUser(id: number, form: Omit<UserForm, 'login'>): Observable<AdminUser> {
    return this.http.put<AdminUser>(`${this.api}/admin/users/${id}`, form);
  }

  resetMfa(id: number): Observable<unknown> {
    return this.http.post(`${this.api}/admin/users/${id}/reset-mfa`, {});
  }

  resetPassword(id: number): Observable<{ temporary_password: string }> {
    return this.http.post<{ temporary_password: string }>(`${this.api}/admin/users/${id}/reset-password`, {});
  }

  setActive(id: number, active: boolean): Observable<AdminUser> {
    return this.http.post<AdminUser>(`${this.api}/admin/users/${id}/${active ? 'activate' : 'deactivate'}`, {});
  }

  roles(): Observable<RoleView[]> {
    return this.http.get<RoleView[]>(`${this.api}/admin/roles`);
  }

  saveRole(id: number, matrix: Record<string, Record<string, boolean>>): Observable<RoleView> {
    return this.http.put<RoleView>(`${this.api}/admin/roles/${id}/permissions`, { matrix });
  }

  audit(filters: AuditFilters, page: number): Observable<Page<AuditRow>> {
    return this.http.get<Page<AuditRow>>(`${this.api}/audit-logs`, { params: this.auditParams(filters).set('page', page).set('per_page', 25) });
  }

  auditCsv(filters: AuditFilters): Observable<Blob> {
    return this.http.get(`${this.api}/audit-logs/export`, { params: this.auditParams(filters), responseType: 'blob' });
  }

  settings(): Observable<SettingsData> {
    return this.http.get<SettingsData>(`${this.api}/admin/settings`);
  }

  rules(): Observable<RuleRow[]> {
    return this.http.get<RuleRow[]>(`${this.api}/admin/rules`);
  }

  setRule(key: string, value: number | (number | null)[]): Observable<RuleRow[]> {
    return this.http.put<RuleRow[]>(`${this.api}/admin/rules`, { key, value });
  }

  resetRule(key: string): Observable<RuleRow[]> {
    return this.http.post<RuleRow[]>(`${this.api}/admin/rules/reset`, { key });
  }

  setHours(practitionerId: number, hours: { weekday: number; start: string; end: string }[]): Observable<{ hours: { weekday: number; start: string; end: string }[]; appointments_outside: number }> {
    return this.http.put<{ hours: { weekday: number; start: string; end: string }[]; appointments_outside: number }>(`${this.api}/admin/practitioners/${practitionerId}/hours`, { hours });
  }

  setSlot(practitionerId: number, minutes: number): Observable<{ slot_minutes: number }> {
    return this.http.put<{ slot_minutes: number }>(`${this.api}/admin/practitioners/${practitionerId}`, { slot_minutes: minutes });
  }

  setTariff(id: number, price: number): Observable<{ price: number }> {
    return this.http.put<{ price: number }>(`${this.api}/admin/tariffs/${id}`, { price });
  }

  setTemplate(key: string, body: string): Observable<{ body: string }> {
    return this.http.put<{ body: string }>(`${this.api}/admin/notification-templates/${key}`, { body });
  }

  private auditParams(f: AuditFilters): HttpParams {
    let params = new HttpParams();
    if (f.q.trim()) params = params.set('q', f.q.trim());
    if (f.kind !== 'Toutes') params = params.set('kind', f.kind);
    return params;
  }
}
