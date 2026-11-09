import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Listes de choix servies par le serveur (GET /choices) : ce que l'administration a enregistré dans Référentiels. Aucune copie dans l'interface. */
export interface Choices {
  nursing: { non_fait: string[]; reporte: string[]; cibles: string[]; postpone_delays: number[] };
  medical: { act_types: string[]; document_types: string[] };
}

const EMPTY: Choices = { nursing: { non_fait: [], reporte: [], cibles: [], postpone_delays: [] }, medical: { act_types: [], document_types: [] } };

@Injectable({ providedIn: 'root' })
export class ChoicesService {
  private readonly http = inject(HttpClient);
  private readonly state = signal<Choices | null>(null);
  private asked = false;

  /** Listes vides tant que la réponse n'est pas arrivée (les écrans affichent alors des listes vides, puis se remplissent). */
  readonly nursing = computed(() => (this.state() ?? EMPTY).nursing);
  readonly medical = computed(() => (this.state() ?? EMPTY).medical);

  /** Charge les listes une seule fois par session de navigateur. */
  load(): void {
    if (this.asked) return;
    this.asked = true;
    this.http.get<Choices>(`${environment.apiUrl}/choices`).subscribe({ next: (c) => this.state.set(c), error: () => (this.asked = false) });
  }

  /** À rappeler après une modification des listes (ou une reconnexion). */
  refresh(): void {
    this.asked = false;
    this.load();
  }
}
