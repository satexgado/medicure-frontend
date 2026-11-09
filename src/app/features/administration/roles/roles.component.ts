import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ACTIONS, Action, MatrixRow, RoleView } from '../data/admin.model';
import { AdminService } from '../data/admin.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Rôles et droits : un profil à la fois, matrice module × action. Le serveur reste seul juge des règles (profils administratifs, accès complet, dernier administrateur). */
@Component({
  imports: [IconComponent],
  selector: 'app-admin-roles',
  templateUrl: './roles.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesComponent {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly actions = ACTIONS;
  protected readonly roles = signal<RoleView[] | null>(null);
  protected readonly selectedId = signal<number | null>(null);
  /** Copie de travail de la matrice du profil choisi (la modification n'est enregistrée qu'au clic). */
  protected readonly draft = signal<MatrixRow[]>([]);
  protected readonly dirty = signal(false);
  protected readonly busy = signal(false);

  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.AdministrationModifier));
  protected readonly role = computed(() => this.roles()?.find((r) => r.id === this.selectedId()) ?? null);
  protected readonly editable = computed(() => this.canEdit() && !this.role()?.full_access);

  constructor() {
    this.load();
  }

  private load(keep?: number): void {
    this.api.roles().subscribe({
      next: (list) => {
        this.roles.set(list);
        this.pick(keep ?? this.selectedId() ?? list[0]?.id ?? null, list);
      },
      error: () => this.roles.set([]),
    });
  }

  protected pick(id: number | null, list = this.roles()): void {
    this.selectedId.set(id);
    this.draft.set((list?.find((r) => r.id === id)?.matrix ?? []).map((m) => ({ ...m, cells: { ...m.cells } })));
    this.dirty.set(false);
  }

  /** Cocher une action coche « Voir » ; décocher « Voir » décoche tout (règle du serveur : toute action suppose « Voir »). */
  protected toggle(row: MatrixRow, action: Action): void {
    if (!this.editable() || row.locked) return;
    this.draft.update((rows) => rows.map((r) => {
      if (r.module !== row.module) return r;
      const cells = { ...r.cells, [action]: !r.cells[action] };
      if (action === 'voir' && !cells.voir) for (const a of ACTIONS) cells[a.key] = false;
      else if (action !== 'voir' && cells[action]) cells.voir = true;
      return { ...r, cells };
    }));
    this.dirty.set(true);
  }

  protected subtitle(): string {
    const r = this.role();
    if (!r) return '';
    const kind = r.full_access ? 'accès complet, droits non modifiables' : r.requires_mfa ? 'profil sensible, double authentification obligatoire' : 'profil standard';
    return `${r.users} utilisateur(s) actif(s) · ${kind}`;
  }

  protected save(): void {
    const r = this.role();
    if (!r || !this.dirty() || this.busy()) return;
    this.busy.set(true);
    const matrix = Object.fromEntries(this.draft().map((m) => [m.module, m.cells]));
    this.api.saveRole(r.id, matrix).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(`Droits du profil « ${r.name} » enregistrés (tracé dans l'audit).`);
        this.load(r.id);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
