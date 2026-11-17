import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { HandoverBoard, HandoverCard } from './releve.model';

/** Droits qui ouvrent la relève : lire les séjours ou les urgences (chaque section est ensuite filtrée par SON droit, côté serveur). */
export const HANDOVER_ENTRY: Permission[] = [Permission.HospitalisationVoir, Permission.UrgencesVoir];

/** La relève se relit chaque minute tant que l'écran est ouvert et visible (sans refaire une trace de lecture). */
export const HANDOVER_REFRESH_MS = 60_000;

/**
 * « Relève » : ce qui a changé chez mes patients depuis la dernière équipe (`GET /api/handover`). Le serveur est la SEULE définition (qui,
 * quoi, depuis quand, drapeaux) ; ici on garde la réponse, la fenêtre et l'étendue choisies, et les gestes « relevé » (appliqués tout de
 * suite à l'écran, annulés si le serveur refuse). Vidé à chaque changement de compte (déconnexion, verrouillage) : jamais de patient d'une session précédente.
 */
@Injectable({ providedIn: 'root' })
export class HandoverService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly board = signal<HandoverBoard | null>(null);
  readonly loading = signal(false);
  readonly failed = signal(false);
  /** Relève prise à l'instant (message de confirmation) : heure et nombre de patients. */
  readonly taken = signal<{ at: string; patients: number } | null>(null);
  readonly acknowledging = signal(false);

  readonly canEnter = computed(() => this.auth.hasAnyPermission(HANDOVER_ENTRY));
  private requested: { window: string | null; scope: string | null } = { window: null, scope: null };

  constructor() {
    const accountId = computed(() => this.auth.user()?.id ?? null);
    effect(() => {
      accountId();
      untracked(() => this.clear());
    });
  }

  /** `refresh` : relecture automatique (le serveur n'en garde pas de trace d'audit) ; sinon une ouverture ou un changement de réglage. */
  load(opts: { window?: string | null; scope?: string | null; refresh?: boolean } = {}): void {
    if (!this.canEnter()) return;
    if (opts.window !== undefined) this.requested.window = opts.window;
    if (opts.scope !== undefined) this.requested.scope = opts.scope;
    let params = new HttpParams();
    if (this.requested.window) params = params.set('window', this.requested.window);
    if (this.requested.scope) params = params.set('scope', this.requested.scope);
    if (opts.refresh) params = params.set('refresh', '1');
    this.loading.set(true);
    this.http.get<HandoverBoard>('/api/handover', { params }).subscribe({
      next: (b) => {
        // Ce que le serveur a retenu devient le réglage affiché (fenêtre par défaut, étendue d'un praticien…).
        this.requested = { window: b.window, scope: b.scope };
        this.board.set(b);
        this.failed.set(false);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  /** Marque (ou démarque) un patient comme relevé : tout de suite à l'écran, annulé si le serveur refuse. */
  setReviewed(card: HandoverCard, reviewed: boolean): void {
    this.patch(card.key, reviewed);
    const call = reviewed ? this.http.post('/api/handover/reviews', { key: card.key }) : this.http.delete(`/api/handover/reviews/${card.key}`);
    call.subscribe({ error: () => this.patch(card.key, !reviewed) });
  }

  /** « J'ai pris la relève » : tout le périmètre affiché est relevé, et l'heure devient le début de « depuis ma dernière relève ». */
  acknowledge(): void {
    const b = this.board();
    if (!b || this.acknowledging()) return;
    this.acknowledging.set(true);
    this.http.post<{ at: string; patients: number }>('/api/handover/acknowledge', { window: b.window, scope: b.scope }).subscribe({
      next: (r) => {
        this.acknowledging.set(false);
        this.taken.set(r);
        this.load({ refresh: true });
      },
      error: () => this.acknowledging.set(false),
    });
  }

  clear(): void {
    this.board.set(null);
    this.failed.set(false);
    this.loading.set(false);
    this.taken.set(null);
    this.requested = { window: null, scope: null };
  }

  private patch(key: string, reviewed: boolean): void {
    this.board.update((b) => {
      if (!b) return b;
      const patients = b.patients.map((p) => (p.key === key ? { ...p, reviewed } : p));
      return { ...b, patients, summary: { ...b.summary, to_review: patients.filter((p) => !p.reviewed).length } };
    });
  }
}
