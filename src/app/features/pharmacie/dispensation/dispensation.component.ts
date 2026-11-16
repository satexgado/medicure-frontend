import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { PrescriptionDetail, PrescriptionHead, PrescriptionLineView } from '../data/pharmacy.model';
import { PharmacyService } from '../data/pharmacy.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const STATUS_TONE: Record<string, string> = { 'En attente': '', Partielle: 'warning', Délivrée: 'success' };

/** Dispensation : ordonnances validées, lot proposé en FEFO (premier périmé, premier sorti), quantité bornée par la prescription, envoi à la caisse. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-ph-dispensation',
  templateUrl: './dispensation.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacyDispensationComponent {
  private readonly api = inject(PharmacyService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly tone = STATUS_TONE;
  protected readonly list = signal<PrescriptionHead[] | null>(null);
  /** La liste ouvre sur le travail (en attente, partielles) ; les ordonnances déjà délivrées se montrent à la demande. */
  protected readonly showDelivered = signal(false);
  protected readonly delivered = computed(() => (this.list() ?? []).filter((o) => o.status === 'Délivrée').length);
  protected readonly visible = computed(() => (this.list() === null ? null : this.list()!.filter((o) => this.showDelivered() || o.status !== 'Délivrée')));
  protected readonly current = signal<number | null>(null);
  protected readonly detail = signal<PrescriptionDetail | null>(null);
  protected readonly lots = signal<Record<number, number>>({});
  protected readonly qtys = signal<Partial<Record<number, string>>>({});
  protected readonly busy = signal(false);
  protected readonly canDeliver = computed(() => this.auth.hasPermission(Permission.PharmacieCreer));

  /** Quantités qui partiront à la validation : lignes ouvertes, sans allergie bloquante, avec un lot et une quantité. */
  protected readonly items = computed(() => (this.detail()?.lines ?? [])
    .map((l) => ({ line: l, lot: this.lotOf(l), qty: this.qtyOf(l) }))
    .filter((x) => x.line.open && !x.line.allergy && x.lot !== null && x.qty > 0));
  protected readonly total = computed(() => this.items().reduce((sum, x) => sum + x.qty * x.line.unit_price, 0));

  constructor() {
    this.load(true);
  }

  private load(first = false): void {
    this.api.prescriptions().subscribe({
      next: (l) => {
        this.list.set(l);
        const open = l.find((o) => o.status !== 'Délivrée') ?? l[0];
        if (first && open) this.select(open.id);
      },
      error: () => this.list.set([]),
    });
    this.api.refreshCounts();
  }

  protected select(id: number): void {
    this.current.set(id);
    this.lots.set({});
    this.qtys.set({});
    this.api.prescription(id).subscribe({ next: (d) => this.detail.set(d), error: () => this.detail.set(null) });
  }

  /** Lot choisi, sinon le premier proposé (FEFO). */
  protected lotOf(l: PrescriptionLineView): number | null {
    return this.lots()[l.id] ?? l.lots[0]?.id ?? null;
  }

  protected qtyOf(l: PrescriptionLineView): number {
    const raw = this.qtys()[l.id];
    return raw === undefined ? (l.rest ?? 0) : toAmount(raw);
  }

  protected qtyText(l: PrescriptionLineView): string {
    return this.qtys()[l.id] ?? (l.rest === null ? '' : String(l.rest));
  }

  protected restText(l: PrescriptionLineView): { text: string; tone: string } {
    const q = this.qtyOf(l);
    if (l.rest === null) return { text: 'Quantité à votre appréciation (posologie non lisible)', tone: 'warn' };
    const after = l.rest - q;
    if (after < 0) return { text: 'Dépasse la prescription', tone: 'bad' };
    return after > 0 ? { text: `Reste à délivrer après : ${after}`, tone: 'warn' } : { text: 'Prescription complète', tone: 'ok' };
  }

  protected pickLot(l: PrescriptionLineView, lotId: number): void {
    this.lots.update((m) => ({ ...m, [l.id]: lotId }));
  }

  protected setQty(l: PrescriptionLineView, value: string): void {
    this.qtys.update((m) => ({ ...m, [l.id]: value }));
  }

  protected deliver(): void {
    const id = this.current();
    if (id === null || !this.items().length || this.busy()) return;
    this.busy.set(true);
    this.api.dispense(id, this.items().map((x) => ({ line_id: x.line.id, lot_id: x.lot as number, quantity: x.qty }))).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.detail.set(r.prescription);
        this.lots.set({});
        this.qtys.set({});
        this.toast.success(`Délivré. Stock décrémenté par lot, ${fcfa(r.amount)} envoyés à la caisse.`);
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
