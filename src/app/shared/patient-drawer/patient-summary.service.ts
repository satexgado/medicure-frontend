import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PatientSummary } from './patient-summary.model';

/** Durée pendant laquelle une fiche rapide déjà lue est réutilisée (évite d'inonder le journal d'audit à chaque réouverture). */
export const SUMMARY_CACHE_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class PatientSummaryService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/patients`;
  private readonly cache = new Map<string, { at: number; data: PatientSummary }>();

  /** Fiche rapide d'un patient ; `force` ignore le cache (bouton « Réessayer »). */
  get(code: string, force = false): Observable<PatientSummary> {
    const hit = this.cache.get(code);
    if (!force && hit && Date.now() - hit.at < SUMMARY_CACHE_MS) return of(hit.data);
    return this.http
      .get<PatientSummary>(`${this.base}/${encodeURIComponent(code)}/summary`)
      .pipe(tap((data) => this.cache.set(code, { at: Date.now(), data })));
  }

  /**
   * Vide la mémoire : après une modification qui change la fiche (rendez-vous pris, paiement…) et à la fermeture de la coque
   * (déconnexion) — des données de santé ne restent jamais en mémoire d'un compte au suivant.
   */
  clear(): void {
    this.cache.clear();
  }
}
