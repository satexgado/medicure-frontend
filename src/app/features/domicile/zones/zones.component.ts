import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { toAmount } from '../../caisse/data/cash.util';
import { HomeZone } from '../data/home.model';
import { HomeCareService, ZoneBody } from '../data/home.service';
import { HomeCareStore } from '../data/home.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Draft {
  name: string;
  neighborhoods: string;
  fee: string;
  delay_label: string;
  manual_validation: boolean;
}

/** Zones de visite : quartiers couverts, forfait (le prix du tarif « Domicile » correspondant), délai, validation manuelle. */
@Component({
  imports: [IconComponent],
  selector: 'app-home-zones',
  templateUrl: './zones.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeZonesComponent {
  protected readonly store = inject(HomeCareStore);
  private readonly api = inject(HomeCareService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.VisitesDomicileModifier));
  protected readonly drafts = signal<Record<number, Draft>>({});
  protected readonly busy = signal<number | 'new' | null>(null);

  protected draft(z: HomeZone): Draft {
    return this.drafts()[z.id] ?? { name: z.name, neighborhoods: z.neighborhoods, fee: String(z.fee), delay_label: z.delay, manual_validation: z.manual_validation };
  }

  protected edit(z: HomeZone, patch: Partial<Draft>): void {
    this.drafts.update((d) => ({ ...d, [z.id]: { ...this.draft(z), ...patch } }));
  }

  protected dirty(z: HomeZone): boolean {
    const d = this.drafts()[z.id];
    return !!d && (d.name !== z.name || d.neighborhoods !== z.neighborhoods || toAmount(d.fee) !== z.fee || d.delay_label !== z.delay || d.manual_validation !== z.manual_validation);
  }

  protected save(z: HomeZone): void {
    if (this.busy()) return;
    const d = this.draft(z);
    const body: ZoneBody = { name: d.name.trim(), neighborhoods: d.neighborhoods, fee: toAmount(d.fee), delay_label: d.delay_label.trim(), manual_validation: d.manual_validation };
    this.busy.set(z.id);
    this.api.updateZone(z.id, body).subscribe({
      next: (saved) => {
        this.busy.set(null);
        this.store.zones.update((l) => l.map((x) => (x.id === saved.id ? saved : x)));
        this.drafts.update(({ [z.id]: _gone, ...rest }) => rest);
        this.toast.success(`Zone « ${saved.name} » enregistrée. Elle s'applique aux demandes créées ensuite.`);
      },
      error: (e) => {
        this.busy.set(null);
        this.toast.error(errorText(e));
      },
    });
  }

  protected add(): void {
    if (this.busy()) return;
    const names = new Set(this.store.zones().map((z) => z.name));
    let name = 'Nouvelle zone';
    for (let n = 2; names.has(name); n++) name = `Nouvelle zone ${n}`;
    this.busy.set('new');
    this.api.addZone(name).subscribe({
      next: (zone) => {
        this.busy.set(null);
        this.store.zones.update((l) => [...l, zone]);
        this.toast.success(`Zone « ${zone.name} » ajoutée : renseignez ses quartiers et son forfait.`);
      },
      error: (e) => {
        this.busy.set(null);
        this.toast.error(errorText(e));
      },
    });
  }
}
