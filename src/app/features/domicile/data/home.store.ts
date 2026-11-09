import { Injectable, computed, inject, signal } from '@angular/core';
import { HomeZone, VISIT_FILTERS, VisitFilter, VisitQueue, VisitRow } from './home.model';
import { HomeCareService } from './home.service';

/** État partagé des écrans de la coordination (file, carte, hors zone) et du tiroir d'affectation. Fourni par le cadre `domicile`. */
@Injectable()
export class HomeCareStore {
  private readonly api = inject(HomeCareService);

  readonly queue = signal<VisitQueue | null>(null);
  readonly zones = signal<HomeZone[]>([]);
  readonly filter = signal<VisitFilter>('Tous');
  /** Demande en cours d'affectation (tiroir ouvert). */
  readonly assigning = signal<VisitRow | null>(null);

  readonly rows = computed(() => {
    const f = this.filter();
    return (this.queue()?.requests ?? []).filter((r) => f === 'Tous' || r.status === f);
  });
  readonly toValidate = computed(() => (this.queue()?.requests ?? []).filter((r) => r.status === 'À valider'));
  readonly filters = VISIT_FILTERS;

  count(f: VisitFilter): number {
    return this.queue()?.counts[f] ?? 0;
  }

  load(): void {
    this.api.queue().subscribe({ next: (q) => this.queue.set(q), error: () => this.queue.set({ counts: {} as VisitQueue['counts'], requests: [], refuse_reasons: [] }) });
    this.api.zones().subscribe({ next: (z) => this.zones.set(z), error: () => undefined });
    this.api.refreshCounts();
  }

  /** Une demande vient d'être modifiée par le serveur : recharge la file et les compteurs, ferme le tiroir si c'était elle. */
  replace(row: VisitRow): void {
    this.load();
    if (this.assigning()?.id === row.id) this.assigning.set(null);
  }
}
