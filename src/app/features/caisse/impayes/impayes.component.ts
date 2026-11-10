import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { UnpaidRow } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { daysSince, fcfa } from '../data/cash.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Impayés des jours précédents : reste dû, dernière relance, relance tracée (portail ou téléphone). Chargés par pages au défilement. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-cash-impayes',
  templateUrl: './impayes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashImpayesComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly fcfa = fcfa;
  protected readonly age = daysSince;
  protected readonly rows = signal<UnpaidRow[] | null>(null);
  protected readonly total = signal(0);
  protected readonly count = signal(0);
  protected readonly loading = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly canRemind = computed(() => this.auth.hasPermission(Permission.CaisseModifier));

  private page = 0;
  private lastPage = 1;
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer: IntersectionObserver | null = null;

  constructor() {
    this.loadMore();
    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el) return;
      this.observer = new IntersectionObserver((entries) => entries[0].isIntersecting && this.loadMore());
      this.observer.observe(el);
    });
    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  /** Page suivante, une seule requête à la fois ; le total dû et le nombre de factures viennent du serveur (toutes pages). */
  protected loadMore(): void {
    if (this.loading() || this.page >= this.lastPage) return;
    this.loading.set(true);
    this.api.unpaid(this.page + 1).subscribe({
      next: (r) => {
        this.page = r.meta.current_page;
        this.lastPage = r.meta.last_page;
        this.rows.update((l) => [...(l ?? []), ...r.invoices]);
        this.total.set(r.total_due);
        this.count.set(r.meta.total);
        this.loading.set(false);
        if (this.page === 1) this.api.refreshCounts();
      },
      error: () => {
        this.rows.update((l) => l ?? []);
        this.lastPage = this.page; // pas de nouvelle tentative en boucle
        this.loading.set(false);
      },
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
