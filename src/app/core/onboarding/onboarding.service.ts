import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { AuthService } from '../services/auth.service';

/** Un geste de « Votre première journée » (mêmes champs que `FirstDay` côté serveur ; jamais de donnée de patient). */
export interface FirstDayTask {
  key: string;
  title: string;
  hint: string;
  /** Écran où l'on fait le geste. */
  path: string;
  /** Fait = le journal d'audit contient une action de ce compte pour ce geste. */
  done: boolean;
  done_at: string | null;
}

export interface FirstDayState {
  tasks: FirstDayTask[];
  done: number;
  total: number;
}

/**
 * « Votre première journée » : les gestes du métier de la personne et ceux qu'elle a déjà faits, lus sur le serveur (`GET /api/me/onboarding`).
 * Rien n'est coché à la main : le serveur coche d'après le journal d'audit du compte. Chargé par la carte de l'accueil (morceau paresseux) ;
 * l'accueil lit `next()` pour proposer la suite quand « À traiter maintenant » est vide.
 */
@Injectable({ providedIn: 'root' })
export class OnboardingService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  /** null = pas encore lu (ou panne réseau) : on n'affiche alors rien de faux. */
  readonly state = signal<FirstDayState | null>(null);
  /** Vrai dès que la première lecture a abouti OU échoué : avant, la carte n'affiche rien (pas de repli qui clignote puis change). */
  readonly settled = signal(false);
  readonly tasks = computed(() => this.state()?.tasks ?? []);
  readonly total = computed(() => this.state()?.total ?? 0);
  readonly done = computed(() => this.tasks().filter((t) => t.done).length);
  readonly complete = computed(() => this.total() > 0 && this.done() === this.total());
  /** Le premier geste pas encore fait (dans l'ordre du serveur : le métier d'abord, « Régler votre espace » en dernier). */
  readonly next = computed(() => this.tasks().find((t) => !t.done) ?? null);

  load(): void {
    this.http.get<FirstDayState>('/api/me/onboarding').subscribe({
      next: (s) => { this.state.set(s); this.settled.set(true); },
      error: () => this.settled.set(true), // une panne laisse la dernière liste connue ; l'accueil reste utilisable
    });
  }

  constructor() {
    // Déconnexion ou verrouillage : plus aucune liste en mémoire (la personne suivante est quelqu'un d'autre).
    effect(() => {
      if (this.auth.locked() || !this.auth.user()) untracked(() => { this.state.set(null); this.settled.set(false); });
    });
  }
}
