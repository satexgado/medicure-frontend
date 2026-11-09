import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { OrdersView, PharmacyReport, Suggestion } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** Commande suggérée (produits sous leur seuil) et rapport mensuel : consommation, pertes valorisées, export. */
@Component({
  imports: [IconComponent],
  selector: 'app-ph-commandes',
  templateUrl: './commandes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyCommandesComponent {
  private readonly api = inject(PharmacyService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly orders = signal<OrdersView | null>(null);
  protected readonly qtys = signal<Partial<Record<number, string>>>({});
  protected readonly report = signal<PharmacyReport | null>(null);
  protected readonly busy = signal(false);
  protected readonly canOrder = computed(() => this.auth.hasPermission(Permission.PharmacieModifier));
  protected readonly canExport = computed(() => this.auth.hasPermission(Permission.PharmacieExporter));

  /** Les six derniers mois, du plus récent au plus ancien. */
  protected readonly months = (() => {
    const now = new Date();
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` };
    });
  })();
  protected readonly month = signal(this.months[0].value);
  protected readonly monthLabel = computed(() => this.months.find((m) => m.value === this.month())?.label ?? '');
  protected readonly bars = computed(() => {
    const rows = this.report()?.consumption.slice(0, 6) ?? [];
    const max = Math.max(1, ...rows.map((r) => r.quantity));
    return rows.map((r) => ({ ...r, width: Math.round((r.quantity / max) * 100) }));
  });
  protected readonly total = computed(() => (this.orders()?.suggestions ?? []).reduce((s, o) => s + this.quantityOf(o) * o.unit_price, 0));

  constructor() {
    this.loadOrders();
    this.loadReport();
  }

  private loadOrders(): void {
    this.api.orders().subscribe({ next: (o) => this.orders.set(o), error: () => this.orders.set({ suggestions: [], open: [], recent: [], supplier: '' }) });
  }

  private loadReport(): void {
    this.api.report(this.month()).subscribe({ next: (r) => this.report.set(r), error: () => this.report.set(null) });
  }

  protected quantityOf(s: Suggestion): number {
    const raw = this.qtys()[s.drug_id];
    return raw === undefined ? s.quantity : toAmount(raw);
  }

  protected setQty(s: Suggestion, value: string): void {
    this.qtys.update((q) => ({ ...q, [s.drug_id]: value }));
  }

  protected pickMonth(value: string): void {
    this.month.set(value);
    this.loadReport();
  }

  protected send(): void {
    const lines = (this.orders()?.suggestions ?? []).map((s) => ({ drug_id: s.drug_id, quantity: this.quantityOf(s) })).filter((l) => l.quantity > 0);
    if (!lines.length || this.busy()) return;
    this.busy.set(true);
    this.api.sendOrder(lines).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.orders.set(r.orders);
        this.qtys.set({});
        this.toast.success(`Commande ${r.code} envoyée à ${r.orders.supplier}.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected export(): void {
    this.api.exportReport(this.month()).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `pharmacie-${this.month()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success(`Rapport de ${this.monthLabel()} exporté (CSV, ouvrable dans Excel).`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
