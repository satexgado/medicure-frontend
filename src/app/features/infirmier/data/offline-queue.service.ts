import { Injectable, computed, signal } from '@angular/core';

export type QueuedKind = 'done' | 'not-done' | 'postpone' | 'vitals' | 'transmission' | 'visit';

export interface QueuedAction {
  /** Identifiant de saisie : le serveur le reconnaît, un renvoi ne crée jamais de doublon. */
  uuid: string;
  /** Auteur de la saisie : sur une tablette partagée, seul son auteur la renvoie (jamais attribuée à un autre soignant). */
  userId: number;
  kind: QueuedKind;
  url: string;
  body: Record<string, unknown>;
  label: string;
  patientCode: string;
  queuedAt: string;
  status: 'pending' | 'failed';
  error?: string;
  /** Soin concerné (pour marquer « non synchronisé » sur sa carte). */
  taskId?: number;
}

const KEY = 'medicure.nursing.queue';

/**
 * File des saisies faites hors ligne, conservée sur la tablette (localStorage) pour survivre à un rechargement.
 * Rejeu dans l'ordre de saisie ; une saisie refusée par le serveur reste dans le journal des échecs, jamais perdue en silence.
 */
@Injectable({ providedIn: 'root' })
export class OfflineQueueService {
  readonly items = signal<QueuedAction[]>(this.read());
  readonly pending = computed(() => this.items().filter((i) => i.status === 'pending'));
  readonly failed = computed(() => this.items().filter((i) => i.status === 'failed'));
  readonly pendingTaskIds = computed(() => new Set(this.pending().map((i) => i.taskId).filter((id): id is number => id !== undefined)));

  enqueue(action: Omit<QueuedAction, 'queuedAt' | 'status'>): void {
    this.write([...this.items(), { ...action, queuedAt: new Date().toISOString(), status: 'pending' }]);
  }

  remove(uuid: string): void {
    this.write(this.items().filter((i) => i.uuid !== uuid));
  }

  fail(uuid: string, error: string): void {
    this.write(this.items().map((i) => (i.uuid === uuid ? { ...i, status: 'failed', error } : i)));
  }

  /** Le soignant a pris connaissance d'un échec : il quitte le journal. */
  dismissFailed(): void {
    this.write(this.items().filter((i) => i.status !== 'failed'));
  }

  private write(items: QueuedAction[]): void {
    this.items.set(items);
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Stockage plein ou refusé : la file reste en mémoire pour cette session.
    }
  }

  private read(): QueuedAction[] {
    try {
      const raw = localStorage.getItem(KEY);
      return raw ? (JSON.parse(raw) as QueuedAction[]) : [];
    } catch {
      return [];
    }
  }
}
