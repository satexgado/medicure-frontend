import { HttpClient } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';

/** Un chiffre de « Ma situation » : un agrégat de l'unité (jamais un nom ni un code de patient), sa veille à la même heure, l'écran où l'on creuse. */
export interface SituationFigure {
  key: string;
  label: string;
  value: number;
  /** `FCFA`, `%` ou rien (un nombre). */
  unit: 'FCFA' | '%' | null;
  /** Valeur de la comparaison (hier à la même heure), null quand le chiffre n'a pas de comparaison (état à l'instant). */
  previous: number | null;
  /** Ce qui est « mieux » : sert la couleur de la tendance (null = neutre, la hausse n'est ni bonne ni mauvaise). */
  better: 'up' | 'down' | null;
  /** Libellé de la comparaison (« hier à la même heure »). */
  compare: string | null;
  tone: 'warning' | 'danger' | null;
  hint: string | null;
  path: string | null;
}

/** Droits de lecture dont au moins un ouvre un chiffre (le serveur filtre chiffre par chiffre) : sans eux, aucune requête et aucun bloc. */
export const SITUATION_ENTRY_RIGHTS: Permission[] = [
  Permission.AgendaVoir, Permission.DossierMedicalVoir, Permission.PrescriptionsSoinsVoir, Permission.CaisseVoir, Permission.DirectionVoir,
  Permission.HospitalisationVoir, Permission.UrgencesVoir, Permission.LaboratoireVoir, Permission.ImagerieVoir, Permission.PharmacieVoir,
  Permission.BlocVoir, Permission.MaterniteVoir, Permission.VisitesDomicileVoir, Permission.ComptabiliteVoir, Permission.RhVoir, Permission.QualiteVoir,
];

/** Les chiffres se relisent chaque minute tant que l'accueil est visible. */
export const SITUATION_REFRESH_MS = 60_000;

/**
 * « Ma situation » : les chiffres vivants de l'unité de la personne (`GET /api/me/situation`). Le serveur ne renvoie que ce que le compte
 * peut lire, les plus proches de son métier en premier. Lu par l'accueil seulement (bloc paresseux) ; une panne réseau laisse les derniers
 * chiffres connus ; changer de compte (déconnexion, autre session) vide la mémoire.
 */
@Injectable({ providedIn: 'root' })
export class SituationService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  readonly figures = signal<SituationFigure[]>([]);
  /** Heure (ISO) du dernier calcul reçu. */
  readonly generatedAt = signal<string | null>(null);
  /** Vrai une fois la première réponse reçue (même vide) : avant, on ne sait pas si le profil a des chiffres. */
  readonly settled = signal(false);
  readonly failed = signal(false);

  /** Le profil a-t-il un bloc « Ma situation » ? Un droit de lecture suffit ; une réponse vide (aucun chiffre) le retire. */
  readonly available = computed(() => this.auth.hasAnyPermission(SITUATION_ENTRY_RIGHTS) && !(this.settled() && this.figures().length === 0 && !this.failed()));

  constructor() {
    // Autre compte (ou plus de session) : plus aucun chiffre de la personne précédente.
    const accountId = computed(() => this.auth.user()?.id ?? null);
    effect(() => {
      accountId();
      untracked(() => this.clear());
    });
  }

  refresh(): void {
    if (!this.auth.hasAnyPermission(SITUATION_ENTRY_RIGHTS)) return;
    this.http.get<{ figures: SituationFigure[]; generated_at: string }>('/api/me/situation').subscribe({
      next: (r) => {
        this.figures.set(r.figures ?? []);
        this.generatedAt.set(r.generated_at ?? null);
        this.failed.set(false);
        this.settled.set(true);
      },
      error: () => {
        this.failed.set(true);
        this.settled.set(true);
      },
    });
  }

  clear(): void {
    this.figures.set([]);
    this.generatedAt.set(null);
    this.settled.set(false);
    this.failed.set(false);
  }
}
