import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { UnpaidRow } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { fcfa } from '../data/cash.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Impayés des jours précédents : reste dû, dernière relance, relance tracée (portail ou téléphone). */
@Component({
  imports: [IconComponent],
  selector: 'app-cash-impayes',
  templateUrl: './impayes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashImpayesComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly fcfa = fcfa;
  protected readonly rows = signal<UnpaidRow[] | null>(null);
  protected readonly total = signal(0);
  protected readonly busy = signal<string | null>(null);
  protected readonly canRemind = computed(() => this.auth.hasPermission(Permission.CaisseModifier));

  constructor() {
    this.api.unpaid().subscribe({
      next: (r) => {
        this.rows.set(r.invoices);
        this.total.set(r.total_due);
        this.api.refreshCounts();
      },
      error: () => this.rows.set([]),
    });
  }

  protected remind(row: UnpaidRow): void {
    if (this.busy()) return;
    this.busy.set(row.code);
    this.api.remind(row.code).subscribe({
      next: (r) => {
        this.busy.set(null);
        this.rows.update((l) => (l ?? []).map((x) => (x.code === row.code ? { ...x, last_reminder: r.last_reminder } : x)));
        this.toast.success(`Relance tracée pour ${row.patient.nom_complet}.`);
      },
      error: (e) => {
        this.busy.set(null);
        this.toast.error(errorText(e));
      },
    });
  }

  /** Ouvre la facture dans « À encaisser » pour encaisser le solde. */
  protected collect(row: UnpaidRow): void {
    void this.router.navigate(['/caisse/jour'], { queryParams: { facture: row.code } });
  }
}
