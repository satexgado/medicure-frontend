import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { toAmount } from '../../caisse/data/cash.util';
import { CatalogRow, InventorySheet, StoreLocation } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';

/** Transferts du magasin central vers les autres magasins, et inventaire physique (tous les produits comptés, chaque écart motivé). */
@Component({
  selector: 'app-ph-stock',
  templateUrl: './stock.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyStockComponent {
  private readonly api = inject(PharmacyService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  /** Destinations d'un transfert : les magasins en service autres que le central (servis par le serveur). */
  protected readonly stores = signal<StoreLocation[]>([]);
  protected readonly destinations = computed(() => this.stores().filter((s) => s.transfer));
  protected readonly products = signal<CatalogRow[]>([]);
  protected readonly drug = signal<number | null>(null);
  protected readonly to = linkedSignal(() => this.destinations()[0]?.code ?? '');
  protected readonly quantity = signal('50');
  protected readonly sheet = signal<InventorySheet | null>(null);
  protected readonly counted = signal<Partial<Record<number, string>>>({});
  protected readonly reasons = signal<Partial<Record<number, string>>>({});
  protected readonly busy = signal(false);
  protected readonly canTransfer = computed(() => this.auth.hasPermission(Permission.PharmacieCreer));
  protected readonly canValidate = computed(() => this.auth.hasPermission(Permission.PharmacieValider));
  protected readonly stocked = computed(() => this.products().filter((p) => (p.stocks['central'] ?? 0) > 0));

  protected readonly done = computed(() => (this.sheet()?.rows ?? []).filter((r) => (this.counted()[r.drug_id] ?? '') !== '').length);
  /** Prêt quand tout est compté et que chaque écart a un motif de la liste. */
  protected readonly ready = computed(() => {
    const rows = this.sheet()?.rows ?? [];
    return rows.length > 0 && rows.every((r) => (this.counted()[r.drug_id] ?? '') !== '' && (this.gap(r.drug_id, r.theoretical) === 0 || !!this.reasons()[r.drug_id]));
  });

  constructor() {
    this.api.locations().subscribe({ next: (l) => this.stores.set(l) });
    this.loadCatalog();
    this.loadSheet();
  }

  private loadCatalog(): void {
    this.api.catalog().subscribe({
      next: (c) => {
        this.products.set(c);
        if (this.drug() === null) this.drug.set(c.find((p) => (p.stocks['central'] ?? 0) > 0)?.id ?? null);
      },
      error: () => this.products.set([]),
    });
  }

  private loadSheet(): void {
    this.api.inventory().subscribe({ next: (s) => this.sheet.set(s), error: () => this.sheet.set({ rows: [], reasons: [] }) });
  }

  protected gap(id: number, theoretical: number): number {
    return toAmount(this.counted()[id] ?? '') - theoretical;
  }

  protected gapText(id: number, theoretical: number): string {
    if ((this.counted()[id] ?? '') === '') return '—';
    const g = this.gap(id, theoretical);
    return `${g > 0 ? '+' : ''}${g}`;
  }

  protected count(id: number, value: string): void {
    this.counted.update((c) => ({ ...c, [id]: value }));
  }

  protected reason(id: number, value: string): void {
    this.reasons.update((r) => ({ ...r, [id]: value }));
  }

  protected transfer(): void {
    const id = this.drug();
    const q = toAmount(this.quantity());
    if (id === null || q < 1 || this.busy()) return;
    this.busy.set(true);
    this.api.transfer(id, this.to(), q).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.products.set(r.catalog);
        this.loadSheet();
        this.toast.success(`${q} ${r.catalog.find((p) => p.id === id)?.name} transférés vers ${this.stores().find((d) => d.code === this.to())?.name}.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected validate(): void {
    const rows = this.sheet()?.rows ?? [];
    if (!this.ready() || this.busy()) return;
    this.busy.set(true);
    this.api.validateInventory(rows.map((r) => ({ drug_id: r.drug_id, counted: toAmount(this.counted()[r.drug_id] ?? ''), reason: this.gap(r.drug_id, r.theoretical) !== 0 ? this.reasons()[r.drug_id] : undefined }))).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.counted.set({});
        this.reasons.set({});
        this.loadSheet();
        this.loadCatalog();
        this.toast.success(`Inventaire ${r.code} validé. ${r.gaps ? `${r.gaps} écart(s) tracé(s).` : 'Aucun écart.'}`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
