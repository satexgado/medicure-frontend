import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { FlowBoard } from './flow.model';

/** Droits « voir » dont un seul ouvre le Parcours : le serveur filtre ensuite chaque couloir par son propre droit. */
export const FLOW_ENTRY: Permission[] = [
  Permission.AgendaVoir, Permission.CaisseVoir, Permission.DossierMedicalVoir, Permission.LaboratoireVoir,
  Permission.ImagerieVoir, Permission.PharmacieVoir, Permission.UrgencesVoir,
];

/** Rafraîchissement du Parcours ouvert (comme le tableau des urgences). */
export const FLOW_REFRESH_MS = 30_000;

/** Lecture partagée du Parcours : la page « Qui est où ? » et le bloc « À votre poste » de l'accueil lisent la même réponse. */
@Injectable({ providedIn: 'root' })
export class FlowStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly board = signal<FlowBoard | null>(null);
  readonly failed = signal(false);
  readonly loaded = signal(false);

  /** La personne a-t-elle au moins un droit de lecture d'une station ? (sinon aucun appel : le serveur refuserait) */
  readonly canEnter = computed(() => FLOW_ENTRY.some((p) => this.auth.hasPermission(p)));
  /** Couloirs où la personne agit (« mes voies »). */
  readonly mine = computed(() => (this.board()?.lanes ?? []).filter((l) => l.mine));

  load(): void {
    if (!this.canEnter()) return;
    this.http.get<FlowBoard>(`${environment.apiUrl}/flow`).subscribe({
      next: (b) => {
        this.board.set(b);
        this.failed.set(false);
        this.loaded.set(true);
      },
      error: (e: HttpErrorResponse) => {
        // Un refus de droit n'est pas une panne : l'écran le dit autrement.
        this.failed.set(e.status !== 403);
        this.loaded.set(true);
      },
    });
  }
}
