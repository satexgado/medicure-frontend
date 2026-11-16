import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Permission } from '../../../core/models/auth/permission.enum';

/** Un patient reconnaissable d'un coup d'œil : jamais de donnée médicale, de montant ni de couverture. */
export interface SearchPatient {
  code: string;
  name: string;
  sexe: 'F' | 'M' | null;
  age: number | null;
  last_visit: string | null;
  /** Numéro du jour (« 042 »), s'il en a un. */
  ticket: string | null;
  /** Seulement avec le droit de lire le dossier administratif. */
  phone?: string | null;
  /** Étape du parcours du jour où il se trouve, lue avec les droits de la personne. */
  where?: { label: string; since: string | null };
}

export interface SearchDocument {
  kind: 'invoice' | 'lab';
  code: string;
  patient: string;
  patient_code: string | null;
  note: string;
}

export interface SearchResult {
  q: string;
  patients: SearchPatient[];
  /** Il y a d'autres patients que ceux listés. */
  more: boolean;
  documents: SearchDocument[];
}

/** Droits qui ouvrent la recherche de patients (les mêmes que la fiche rapide : le serveur reste juge, famille par famille). */
export const PATIENT_SEARCH_ENTRY: Permission[] = [
  Permission.DossierAdminVoir, Permission.DossierMedicalVoir, Permission.AgendaVoir, Permission.CaisseVoir, Permission.LaboratoireVoir,
  Permission.PharmacieVoir, Permission.HospitalisationVoir, Permission.UrgencesVoir, Permission.ImagerieVoir, Permission.BlocVoir,
  Permission.MaterniteVoir, Permission.VisitesDomicileVoir, Permission.PrescriptionsSoinsVoir,
];

/** Longueur minimale d'une recherche (le serveur applique la même). */
export const SEARCH_MIN = 2;

/** Recherche universelle de l'en-tête (Ctrl K) : une saisie, plusieurs familles de résultats selon les droits. */
@Injectable({ providedIn: 'root' })
export class UniversalSearchService {
  private readonly http = inject(HttpClient);

  search(q: string): Observable<SearchResult> {
    return this.http.get<SearchResult>(`${environment.apiUrl}/search`, { params: new HttpParams().set('q', q.trim()) });
  }
}
