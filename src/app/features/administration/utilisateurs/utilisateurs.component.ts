import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { AdminUser, RoleRef, UserForm } from '../data/admin.model';
import { AdminService } from '../data/admin.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

type Tab = 'actifs' | 'desactives' | 'tous';
const TABS: { key: Tab; label: string }[] = [{ key: 'actifs', label: 'Actifs' }, { key: 'desactives', label: 'Désactivés' }, { key: 'tous', label: 'Tous' }];
const EMPTY: UserForm = { name: '', login: '', fonction: '', service: '', tel: '', roles: [], mfa: false };

/** Comptes du personnel : création avec mot de passe provisoire, modification, désactivation (un compte n'est jamais supprimé). */
@Component({
  selector: 'app-admin-utilisateurs',
  imports: [IconComponent, ConfirmModalComponent],
  templateUrl: './utilisateurs.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtilisateursComponent {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly tabs = TABS;
  protected readonly tab = signal<Tab>('actifs');
  protected readonly users = signal<AdminUser[] | null>(null);
  protected readonly roles = signal<RoleRef[]>([]);
  protected readonly activeCount = signal(0);

  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.AdministrationCreer));
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.AdministrationModifier));

  // Tiroir de création / modification.
  protected readonly drawer = signal<{ editing: AdminUser | null } | null>(null);
  protected readonly form = signal<UserForm>({ ...EMPTY });
  protected readonly busy = signal(false);
  protected readonly mfaForced = computed(() => this.roles().some((r) => this.form().roles.includes(r.id) && r.requires_mfa));
  protected readonly canSave = computed(() => this.form().name.trim().length >= 3 && /^[a-z][a-z0-9._-]{2,39}$/.test(this.form().login) && this.form().roles.length > 0 && !this.busy());

  /** Mot de passe provisoire : montré une seule fois, à remettre en main propre. */
  protected readonly temporary = signal<{ login: string; password: string } | null>(null);
  protected readonly toDeactivate = signal<AdminUser | null>(null);

  constructor() {
    this.load();
  }

  protected setTab(t: Tab): void {
    this.tab.set(t);
    this.load();
  }

  private load(): void {
    this.api.users(this.tab()).subscribe({
      next: (r) => {
        this.users.set(r.users);
        this.roles.set(r.roles);
        this.activeCount.set(r.active_count);
      },
      error: () => this.users.set([]),
    });
  }

  protected sensitive(u: AdminUser): boolean {
    return u.mfa_required;
  }

  // ---- Tiroir ----
  protected openCreate(): void {
    this.form.set({ ...EMPTY });
    this.drawer.set({ editing: null });
  }

  protected openEdit(u: AdminUser): void {
    this.form.set({ name: u.name, login: u.login, fonction: u.fonction ?? '', service: u.service ?? '', tel: u.tel ?? '', roles: u.roles.map((r) => r.id), mfa: u.mfa });
    this.drawer.set({ editing: u });
  }

  protected field(key: 'name' | 'login' | 'fonction' | 'service' | 'tel', value: string): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  protected toggleRole(id: number): void {
    this.form.update((f) => ({ ...f, roles: f.roles.includes(id) ? f.roles.filter((r) => r !== id) : [...f.roles, id] }));
  }

  protected toggleMfa(): void {
    if (!this.mfaForced()) this.form.update((f) => ({ ...f, mfa: !f.mfa }));
  }

  protected save(): void {
    const drawer = this.drawer();
    if (!drawer || !this.canSave()) return;
    this.busy.set(true);
    const f = this.form();
    const done = () => {
      this.busy.set(false);
      this.drawer.set(null);
      this.load();
    };
    const fail = (e: unknown) => {
      this.busy.set(false);
      this.toast.error(errorText(e));
    };
    if (drawer.editing) {
      const { login: _login, ...rest } = f;
      this.api.updateUser(drawer.editing.id, rest).subscribe({ next: () => { done(); this.toast.success('Compte modifié.'); }, error: fail });
    } else {
      this.api.createUser(f).subscribe({ next: (r) => { done(); this.temporary.set({ login: r.user.login, password: r.temporary_password }); }, error: fail });
    }
  }

  // ---- Actions de ligne ----
  protected reset(u: AdminUser): void {
    this.api.resetPassword(u.id).subscribe({ next: (r) => this.temporary.set({ login: u.login, password: r.temporary_password }), error: (e) => this.toast.error(errorText(e)) });
  }

  /** Téléphone perdu : le second facteur est effacé et les appareils enregistrés révoqués ; un nouvel enrôlement est demandé à la prochaine connexion. */
  protected resetMfa(u: AdminUser): void {
    this.api.resetMfa(u.id).subscribe({ next: () => this.toast.success(`Double authentification de ${u.login} réinitialisée : un nouvel enrôlement sera demandé.`), error: (e) => this.toast.error(errorText(e)) });
  }

  protected toggle(u: AdminUser): void {
    if (u.active) this.toDeactivate.set(u);
    else this.apply(u, true);
  }

  protected confirmDeactivate(): void {
    const u = this.toDeactivate();
    if (u) this.apply(u, false);
    this.toDeactivate.set(null);
  }

  private apply(u: AdminUser, active: boolean): void {
    this.api.setActive(u.id, active).subscribe({
      next: () => {
        this.toast.success(active ? 'Compte réactivé.' : "Compte désactivé (conservé dans l'audit).");
        this.load();
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
