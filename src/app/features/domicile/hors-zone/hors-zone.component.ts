import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { VisitRow } from '../data/home.model';
import { HomeCareService } from '../data/home.service';
import { HomeCareStore } from '../data/home.store';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Demandes hors zone : forfait ajusté et acceptation, ou refus avec un motif de la liste. Le patient en est averti par le portail ; sans compte, il est rappelé. */
@Component({
  selector: 'app-home-out-zone',
  imports: [PatientLinkDirective],
  templateUrl: './hors-zone.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeOutZoneComponent {
  protected readonly store = inject(HomeCareStore);
  private readonly api = inject(HomeCareService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly canDecide = computed(() => this.auth.hasPermission(Permission.VisitesDomicileValider));
  protected readonly reasons = computed(() => this.store.queue()?.refuse_reasons ?? []);
  /** Forfaits saisis et motifs choisis, par demande. */
  protected readonly fees = signal<Record<number, string>>({});
  protected readonly picked = signal<Record<number, string>>({});
  protected readonly busy = signal<number | null>(null);

  protected fee(r: VisitRow): string {
    return this.fees()[r.id] ?? String(r.fee ?? 0);
  }

  protected amount(r: VisitRow): number {
    return toAmount(this.fee(r));
  }

  protected setFee(r: VisitRow, value: string): void {
    this.fees.update((f) => ({ ...f, [r.id]: value }));
  }

  protected pick(r: VisitRow, reason: string): void {
    this.picked.update((p) => ({ ...p, [r.id]: p[r.id] === reason ? '' : reason }));
  }

  protected accept(r: VisitRow): void {
    this.run(r, this.api.accept(r.id, this.amount(r)), `Demande acceptée avec forfait ${fcfa(this.amount(r))}. À affecter.`);
  }

  protected refuse(r: VisitRow): void {
    const reason = this.picked()[r.id];
    if (!reason) return this.toast.error('Choisissez un motif de refus.');
    this.run(r, this.api.refuse(r.id, reason), `Demande refusée (${reason}). ${r.needs_call ? 'Rappelez le patient.' : 'Le patient est notifié.'}`);
  }

  private run(r: VisitRow, call: ReturnType<HomeCareService['accept']>, message: string): void {
    if (this.busy()) return;
    this.busy.set(r.id);
    call.subscribe({
      next: (row) => {
        this.busy.set(null);
        this.toast.success(message);
        this.store.replace(row);
      },
      error: (e) => {
        this.busy.set(null);
        this.toast.error(errorText(e));
      },
    });
  }
}
