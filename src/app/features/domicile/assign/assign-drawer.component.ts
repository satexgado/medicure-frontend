import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { HomeStaff, TourSlot, VisitRow } from '../data/home.model';
import { HomeCareService } from '../data/home.service';
import { HomeCareStore } from '../data/home.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface TourLine {
  id: number;
  n: number;
  patient: string;
  place: string;
  eta: string;
  isNew: boolean;
}

/** Tiroir d'affectation : soignant disponible, ordre de passage de sa tournée, créneau annoncé au patient (calculé par le serveur). */
@Component({
  imports: [IconComponent],
  selector: 'app-assign-drawer',
  templateUrl: './assign-drawer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssignDrawerComponent {
  readonly row = input.required<VisitRow>();

  private readonly api = inject(HomeCareService);
  private readonly store = inject(HomeCareStore);
  private readonly toast = inject(ToastService);

  protected readonly fcfa = fcfa;
  protected readonly staff = signal<HomeStaff[] | null>(null);
  protected readonly slots = signal<TourSlot[]>([]);
  protected readonly chosen = signal<number | null>(null);
  protected readonly custom = signal<number[] | null>(null);
  protected readonly busy = signal(false);

  protected readonly selected = computed<HomeStaff | null>(() => {
    const list = this.staff() ?? [];
    return list.find((s) => s.id === (this.chosen() ?? this.row().staff?.id)) ?? (list.length ? list[0] : null);
  });

  /** Ordre de passage : celui de la tournée du soignant choisi, la visite à affecter en dernier, sauf si elle y est déjà. */
  protected readonly ids = computed(() => {
    const s = this.selected();
    if (!s) return [];
    const mine = s.tour.map((t) => t.id);
    const known = mine.includes(this.row().id) ? mine : [...mine, this.row().id];
    const wanted = (this.custom() ?? known).filter((id) => known.includes(id));
    return [...wanted, ...known.filter((id) => !wanted.includes(id))];
  });

  protected readonly lines = computed<TourLine[]>(() => {
    const s = this.selected();
    const slots = this.slots();
    return this.ids().map((id, i) => {
      const stop = s?.tour.find((t) => t.id === id);
      const isNew = id === this.row().id;

      return { id, n: i + 1, patient: isNew ? this.row().patient.nom_complet : (stop?.patient ?? ''), place: isNew ? this.row().address : (stop?.address ?? ''), eta: slots[i]?.eta ?? '—', isNew };
    });
  });

  protected readonly window = computed(() => {
    const slot = this.slots()[this.ids().indexOf(this.row().id)];
    return slot ? `entre ${slot.from} et ${slot.to}` : '';
  });

  constructor() {
    this.api.staff().subscribe({
      next: (r) => {
        this.staff.set(r.staff);
        this.slots.set(r.slots);
      },
      error: () => this.staff.set([]),
    });
  }

  protected choose(id: number): void {
    this.chosen.set(id);
    this.custom.set(null);
  }

  protected move(index: number, delta: number): void {
    const a = [...this.ids()];
    const j = index + delta;
    if (j < 0 || j >= a.length) return;
    [a[index], a[j]] = [a[j], a[index]];
    this.custom.set(a);
  }

  /** Part de la journée (08:00–18:00) occupée par un passage : repère visuel de la charge du soignant. */
  protected block(stop: { eta: string | null }): { left: number; width: number } | null {
    if (!stop.eta) return null;
    const [h, m] = stop.eta.split(':').map(Number);
    const start = (h * 60 + m - 25 - 8 * 60) / 600;
    return { left: Math.max(0, start) * 100, width: (50 / 600) * 100 };
  }

  protected callPatient(): void {
    this.api.call(this.row().id).subscribe({
      next: () => this.toast.success(`Appel à ${this.row().patient.nom_complet} (${this.row().patient.phone}) tracé.`),
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected close(): void {
    this.store.assigning.set(null);
  }

  protected confirm(): void {
    const s = this.selected();
    if (!s || this.busy()) return;
    this.busy.set(true);
    this.api.assign(this.row().id, s.id, this.ids()).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(`${r.patient.nom_complet} affecté(e) à ${s.name}. ${r.needs_call ? 'Pensez à rappeler le patient.' : 'Créneau visible dans le portail.'}`);
        this.store.replace(r);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
