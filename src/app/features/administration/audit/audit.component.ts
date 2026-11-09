import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { saveBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { AUDIT_KINDS, AuditRow, KIND_TONE } from '../data/admin.model';
import { AdminService } from '../data/admin.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const SEARCH_DELAY_MS = 300;

/** Journal d'audit : lecture seule, recherche utilisateur / patient, filtre par type d'action, export CSV (lui-même tracé). */
@Component({
  imports: [IconComponent],
  selector: 'app-admin-audit',
  templateUrl: './audit.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuditComponent {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly kinds = AUDIT_KINDS;
  protected readonly tone = KIND_TONE;
  protected readonly rows = signal<AuditRow[] | null>(null);
  protected readonly total = signal(0);
  protected readonly page = signal(1);
  protected readonly lastPage = signal(1);
  protected readonly q = signal('');
  protected readonly kind = signal('Toutes');
  protected readonly loading = signal(false);
  protected readonly canExport = computed(() => this.auth.hasPermission(Permission.AuditExport));
  protected readonly more = computed(() => this.page() < this.lastPage());
  protected readonly range = computed(() => {
    const list = this.rows() ?? [];
    return list.length ? `${list[list.length - 1].date} · ${list[list.length - 1].time} – ${list[0].time}` : '';
  });

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.load(1);
  }

  protected toneOf(action: string): string {
    return this.tone[action] ?? 'neutral';
  }

  protected onSearch(value: string): void {
    this.q.set(value);
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.load(1), SEARCH_DELAY_MS);
  }

  protected setKind(k: string): void {
    this.kind.set(k);
    this.load(1);
  }

  protected loadMore(): void {
    this.load(this.page() + 1);
  }

  private load(page: number): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.api.audit({ q: this.q(), kind: this.kind() }, page).subscribe({
      next: (r) => {
        this.rows.set(page === 1 ? r.data : [...(this.rows() ?? []), ...r.data]);
        this.page.set(r.current_page);
        this.lastPage.set(r.last_page);
        this.total.set(r.total);
        this.loading.set(false);
      },
      error: (e) => {
        this.loading.set(false);
        if (page === 1) this.rows.set([]);
        this.toast.error(errorText(e));
      },
    });
  }

  /** Les lignes affichées, pas « tout » : l'export reprend les filtres courants. */
  protected exportCsv(): void {
    this.api.auditCsv({ q: this.q(), kind: this.kind() }).subscribe({
      next: (blob) => {
        saveBlob(blob, 'journal-audit.csv');
        this.toast.success("Export CSV du journal. L'export est lui-même tracé.");
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
