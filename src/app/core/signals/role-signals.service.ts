import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Permission } from '../models/auth/permission.enum';

/** Un signal « à traiter » d'un métier : le nombre d'éléments et le premier (jamais de donnée médicale). */
export interface RoleSignal {
  count: number;
  first: string | null;
}

/** Clés des signaux, identiques à celles de `RoleSignals` côté serveur. */
export type SignalKey =
  | 'directionAlerts' | 'expensesDue' | 'absencesPending' | 'incidentsLate'
  | 'imagingWork' | 'erLate' | 'postpartumDue' | 'dischargesReady';

/** Droits qui ouvrent au moins un signal (le serveur filtre signal par signal) : sans eux, aucune requête. */
export const SIGNAL_ENTRY_RIGHTS: Permission[] = [
  Permission.DirectionVoir, Permission.ComptabiliteCreer, Permission.ComptabiliteModifier, Permission.RhValider, Permission.QualiteModifier, Permission.QualiteValider,
  Permission.ImagerieModifier, Permission.ImagerieValider, Permission.UrgencesModifier, Permission.UrgencesValider, Permission.MaterniteModifier, Permission.HospitalisationValider,
];

/** Les chiffres se relisent toutes les minutes tant que l'écran est visible. */
export const SIGNALS_REFRESH_MS = 60_000;

/**
 * « Ce qui m'attend » des métiers qui n'avaient aucune pastille (imagerie, urgences, maternité, hospitalisation, direction, comptabilité,
 * RH, qualité). Le serveur ne renvoie que les signaux que le compte peut traiter, et seulement ceux qui ne sont pas à zéro : l'absence d'une
 * clé veut dire « rien à faire ». Lu par `NavModel` (pastilles de la barre, liste « À traiter maintenant » de l'accueil).
 */
@Injectable({ providedIn: 'root' })
export class RoleSignalsService {
  private readonly http = inject(HttpClient);
  readonly signals = signal<Partial<Record<SignalKey, RoleSignal>>>({});

  /** Relit les signaux ; une panne réseau laisse les derniers chiffres connus. */
  refresh(): void {
    this.http.get<{ signals: Partial<Record<SignalKey, RoleSignal>> }>('/api/me/signals').subscribe({
      next: (r) => this.signals.set(r.signals ?? {}),
      error: () => undefined,
    });
  }

  count(key: SignalKey): number {
    return this.signals()[key]?.count ?? 0;
  }

  first(key: SignalKey): string | null {
    return this.signals()[key]?.first ?? null;
  }

  /** Déconnexion ou verrouillage : plus aucun chiffre en mémoire. */
  clear(): void {
    this.signals.set({});
  }
}
