import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { CatalogLot, CatalogRow, StoreLocation, TAG_TONE } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';

/** Catalogue : stock par magasin, état des lots, blocage d'un lot avec motif (droit « modifier »). */
@Component({
  selector: 'app-ph-catalogue',
  templateUrl: './catalogue.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyCatalogueComponent {
  private readonly api = inject(PharmacyService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly tone = TAG_TONE;
  protected readonly rows = signal<CatalogRow[] | null>(null);
  /** Magasins en service : une colonne chacun (le central d'abord). */
  protected readonly locations = signal<StoreLocation[]>([]);
  protected readonly gridColumns = computed(() => `minmax(0, 1.6fr) minmax(0, 1fr) 70px repeat(${this.locations().length}, 80px) 80px minmax(0, 1.3fr)`);
  protected readonly open = signal<number | null>(null);
  protected readonly blocking = signal<number | null>(null);
  protected readonly reason = signal('');
  protected readonly canBlock = computed(() => this.auth.hasPermission(Permission.PharmacieModifier));

  constructor() {
    this.api.locations().subscribe({ next: (l) => this.locations.set(l) });
    this.api.catalog().subscribe({ next: (r) => this.rows.set(r), error: () => this.rows.set([]) });
  }

  protected toggle(id: number): void {
    this.open.update((o) => (o === id ? null : id));
    this.blocking.set(null);
  }

  protected startBlock(lot: CatalogLot): void {
    this.reason.set('');
    this.blocking.set(lot.id);
  }

  protected setBlocked(lot: CatalogLot, blocked: boolean): void {
    this.api.block(lot.id, blocked, this.reason()).subscribe({
      next: (r) => {
        this.rows.set(r.catalog);
        this.blocking.set(null);
        this.toast.success(blocked ? `Lot ${lot.lot} bloqué.` : `Lot ${lot.lot} débloqué.`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
