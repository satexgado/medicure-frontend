import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { fcfa } from '../../caisse/data/cash.util';
import { PharmacyDashboard } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';

/** Tableau de bord de la pharmacie : ruptures, produits sous le seuil, péremptions proches, valeur du stock. */
@Component({
  selector: 'app-ph-dashboard',
  templateUrl: './dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyDashboardComponent {
  private readonly api = inject(PharmacyService);
  private readonly router = inject(Router);

  protected readonly fcfa = fcfa;
  protected readonly data = signal<PharmacyDashboard | null>(null);
  protected readonly window = signal(30);
  protected readonly expiring = computed(() => (this.data()?.expiring ?? []).filter((l) => l.days <= this.window()));
  protected readonly today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });

  constructor() {
    this.api.dashboard().subscribe({ next: (d) => this.data.set(d), error: () => this.data.set({ kpis: { ruptures: 0, below_threshold: 0, expiring: 0, value: 0 }, low: [], expiring: [], windows: [30, 60, 90] }) });
  }

  protected tiles(d: PharmacyDashboard) {
    return [
      { label: 'Ruptures', value: String(d.kpis.ruptures), tone: 'danger' },
      { label: 'Sous le seuil', value: String(d.kpis.below_threshold), tone: 'warning' },
      { label: 'Lots périmant ≤ 90 j', value: String(d.kpis.expiring), tone: 'warning' },
      { label: 'Valeur du stock', value: fcfa(d.kpis.value), tone: 'accent' },
    ];
  }

  protected days(n: number): string {
    return n < 0 ? 'Périmé' : `${n} jours`;
  }

  protected goCatalog(): void {
    void this.router.navigate(['/pharmacie/catalogue']);
  }
}
