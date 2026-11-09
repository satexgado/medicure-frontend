import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { Surgery } from '../data/bloc.model';
import { BlocService } from '../data/bloc.service';

/** Intervention ouverte, partagée par les écrans enfants (préparation, check-list, anesthésie, compte rendu) : chaque action renvoie l'intervention à jour. */
@Injectable()
export class SurgeryState {
  private readonly api = inject(BlocService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly surgery = signal<Surgery | null>(null);
  readonly busy = signal(false);
  readonly canEdit = computed(() => this.auth.hasPermission(Permission.BlocModifier));
  readonly canValidate = computed(() => this.auth.hasPermission(Permission.BlocValider));
  /** Une intervention annulée ou terminée au sens du cycle ne se modifie plus que là où le serveur l'autorise ; ici on ne fait que masquer. */
  readonly cancelled = computed(() => this.surgery()?.status === 'Annulée');

  load(id: number): Observable<Surgery> {
    return this.api.surgery(id).pipe(tap((s) => this.surgery.set(s)));
  }

  /** Exécute une action serveur : met à jour l'intervention, signale le succès (si un texte est donné) ou le motif du refus. */
  run(action: (id: number) => Observable<Surgery>, success?: string, done?: (s: Surgery) => void): void {
    const cur = this.surgery();
    if (!cur || this.busy()) return;
    this.busy.set(true);
    action(cur.id).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.surgery.set(s);
        if (success) this.toast.success(success);
        done?.(s);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
