import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { MaternityOptions, PregnancyFile } from '../data/maternity.model';
import { MaternityService } from '../data/maternity.service';

/** Dossier de grossesse ouvert, partagé par les écrans enfants : chaque action renvoie le dossier à jour (le serveur calcule terme, alertes et échéances). */
@Injectable()
export class DossierState {
  private readonly api = inject(MaternityService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);

  readonly file = signal<PregnancyFile | null>(null);
  readonly options = signal<MaternityOptions | null>(null);
  readonly busy = signal(false);
  readonly canCreate = computed(() => this.auth.hasPermission(Permission.MaterniteCreer));
  readonly canEdit = computed(() => this.auth.hasPermission(Permission.MaterniteModifier));
  readonly canValidate = computed(() => this.auth.hasPermission(Permission.MaterniteValider));

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
  }

  load(id: number): Observable<PregnancyFile> {
    return this.api.file(id).pipe(tap((f) => this.file.set(f)));
  }

  /** Exécute une action serveur : met à jour le dossier, signale le succès ou le motif du refus. */
  run(action: (id: number, f: PregnancyFile) => Observable<PregnancyFile>, success?: string, done?: (f: PregnancyFile) => void): void {
    const cur = this.file();
    if (!cur || this.busy()) return;
    this.busy.set(true);
    action(cur.id, cur).subscribe({
      next: (f) => {
        this.busy.set(false);
        this.file.set(f);
        if (success) this.toast.success(success);
        done?.(f);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
