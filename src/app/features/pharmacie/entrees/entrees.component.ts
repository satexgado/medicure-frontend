import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { toAmount } from '../../caisse/data/cash.util';
import { OrderLine, PurchaseOrderView } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';

interface Entry {
  received: string;
  lot: string;
  expires: string;
  price: string;
}

/** Réception d'une commande : quantité reçue, lot, péremption (MM/AAAA) et prix d'achat par ligne ; un reliquat reste sur la commande. */
@Component({
  selector: 'app-ph-entrees',
  templateUrl: './entrees.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyEntreesComponent {
  private readonly api = inject(PharmacyService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly orders = signal<PurchaseOrderView[] | null>(null);
  protected readonly selected = signal<number | null>(null);
  protected readonly entries = signal<Record<number, Entry>>({});
  protected readonly busy = signal(false);
  protected readonly canReceive = computed(() => this.auth.hasPermission(Permission.PharmacieModifier));
  protected readonly order = computed(() => this.orders()?.find((o) => o.id === this.selected()) ?? this.orders()?.[0] ?? null);

  /** Lignes reçues : chacune exige un lot et une péremption MM/AAAA, et reste dans le reste à recevoir. */
  protected readonly ready = computed(() => {
    const o = this.order();
    if (!o) return false;
    const filled = o.lines.filter((l) => this.qty(l) > 0);
    return filled.length > 0 && filled.every((l) => this.qty(l) <= l.remaining && this.entry(l).lot.trim() !== '' && /^(0[1-9]|1[0-2])\/\d{4}$/.test(this.entry(l).expires.trim()));
  });
  protected readonly gaps = computed(() => this.order()?.lines.filter((l) => this.qty(l) !== l.remaining).length ?? 0);

  constructor() {
    this.api.orders().subscribe({ next: (r) => this.orders.set(r.open), error: () => this.orders.set([]) });
  }

  protected entry(l: OrderLine): Entry {
    return this.entries()[l.id] ?? { received: String(l.remaining), lot: '', expires: '', price: String(l.unit_price) };
  }

  protected qty(l: OrderLine): number {
    return toAmount(this.entry(l).received);
  }

  protected edit(l: OrderLine, patch: Partial<Entry>): void {
    this.entries.update((e) => ({ ...e, [l.id]: { ...this.entry(l), ...patch } }));
  }

  protected pick(id: number): void {
    this.selected.set(id);
    this.entries.set({});
  }

  protected validate(): void {
    const o = this.order();
    if (!o || !this.ready() || this.busy()) return;
    this.busy.set(true);
    const lines = o.lines.filter((l) => this.qty(l) > 0).map((l) => ({ line_id: l.id, received: this.qty(l), lot: this.entry(l).lot.trim(), expires: this.entry(l).expires.trim(), price: toAmount(this.entry(l).price) }));
    this.api.receive(o.id, lines).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.orders.set(r.orders.open);
        this.selected.set(null);
        this.entries.set({});
        this.toast.success(r.status === 'Reçue' ? 'Entrée en stock validée. Les stocks sont mis à jour.' : 'Entrée partielle validée : le reliquat reste sur la commande.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
