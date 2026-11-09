import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Board, BirthBody, CheckBody, ExamBody, MaternityOptions, OpenBody, PatientHit, PregnancyFile } from './maternity.model';

@Injectable({ providedIn: 'root' })
export class MaternityService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/maternity`;

  private p(id: number): string {
    return `${this.api}/pregnancies/${id}`;
  }

  options(): Observable<MaternityOptions> {
    return this.http.get<MaternityOptions>(`${this.api}/options`);
  }

  board(): Observable<Board> {
    return this.http.get<Board>(`${this.api}/board`);
  }

  patients(q: string): Observable<PatientHit[]> {
    return this.http.get<PatientHit[]>(`${this.api}/patients`, { params: new HttpParams().set('q', q) });
  }

  file(id: number): Observable<PregnancyFile> {
    return this.http.get<PregnancyFile>(this.p(id));
  }

  open(body: OpenBody): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.api}/pregnancies`, body);
  }

  addVisit(id: number, visitedOn: string, type: string, text: string): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.p(id)}/visits`, { visited_on: visitedOn, type, text });
  }

  addRisk(id: number, text: string, level: string): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.p(id)}/risks`, { text, level });
  }

  removeRisk(riskId: number): Observable<PregnancyFile> {
    return this.http.delete<PregnancyFile>(`${this.api}/risks/${riskId}`);
  }

  admit(id: number, room: string): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.p(id)}/labor`, { room });
  }

  moveRoom(laborId: number, room: string): Observable<PregnancyFile> {
    return this.http.put<PregnancyFile>(`${this.api}/labors/${laborId}/room`, { room });
  }

  addExam(laborId: number, body: ExamBody): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.api}/labors/${laborId}/exams`, body);
  }

  registerBirth(id: number, body: BirthBody): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.p(id)}/birth`, body);
  }

  newborn(birthId: number, body: Record<string, number | null>): Observable<PregnancyFile> {
    return this.http.put<PregnancyFile>(`${this.api}/births/${birthId}/newborn`, body);
  }

  care(birthId: number, care: string, done: boolean): Observable<PregnancyFile> {
    return this.http.put<PregnancyFile>(`${this.api}/births/${birthId}/care`, { care, done });
  }

  addCheck(birthId: number, body: CheckBody): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.api}/births/${birthId}/checks`, body);
  }

  discharge(birthId: number): Observable<PregnancyFile> {
    return this.http.post<PregnancyFile>(`${this.api}/births/${birthId}/discharge`, {});
  }
}
