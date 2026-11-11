import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { Admissible, BED_STYLE, BedStatus, HospitalPlan, PlanBed } from '../data/hospital.model';
import { HospitalService } from '../data/hospital.service';
import { AdmissionDrawerComponent } from '../admission/admission-drawer.component';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Admission {
  bed: PlanBed;
  patient: Admissible | null;
}

/** Plan des lits : occupation par service, admission (clic sur un lit libre), transfert par glisser-déposer avec motif, lit prêt après nettoyage. */
@Component({
  selector: 'app-hospital-plan',
  imports: [IconComponent, ConfirmModalComponent, AdmissionDrawerComponent],
  templateUrl: './plan.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanComponent {
  private readonly api = inject(HospitalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly style = BED_STYLE;
  protected readonly legend: BedStatus[] = ['libre', 'occupe', 'nettoyage', 'reserve', 'bloque'];
  protected readonly plan = signal<HospitalPlan | null>(null);
  // Premier service actif du plan (les services se paramètrent dans Référentiels).
  protected readonly service = linkedSignal(() => this.plan()?.services[0]?.code ?? '');
  protected readonly blocking = signal<{ bed: PlanBed; unblock: boolean } | null>(null);
  protected readonly blockReason = signal('');
  protected readonly admission = signal<Admission | null>(null);
  protected readonly transfer = signal<{ from: PlanBed; to: PlanBed } | null>(null);
  protected readonly reason = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly canAdmit = computed(() => this.auth.hasPermission(Permission.HospitalisationCreer));
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.HospitalisationModifier));
  private dragged: PlanBed | null = null;

  protected readonly current = computed(() => this.plan()?.services.find((s) => s.code === this.service()) ?? null);
  protected readonly rooms = computed(() => {
    const beds = (this.plan()?.beds ?? []).filter((b) => b.service === this.service());
    return [...new Set(beds.map((b) => b.room))].map((name) => ({ name, beds: beds.filter((b) => b.room === name) }));
  });
  /** Lits proposés dans le tiroir : les lits libres du service du lit touché (un lit réservé n'a pas d'alternative). */
  protected readonly candidates = computed(() => {
    const a = this.admission();
    if (!a) return [];
    return a.bed.status === 'reserve' ? [a.bed] : (this.plan()?.beds ?? []).filter((b) => b.status === 'libre' && b.service === a.bed.service);
  });

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.plan().subscribe({ next: (p) => this.plan.set(p), error: () => this.plan.set(null) });
  }

  protected fcfa = fcfa;

  protected label(status: BedStatus): string {
    return this.plan()?.statuses[status] ?? status;
  }

  protected title(b: PlanBed): string {
    return b.stay?.patient ?? b.reserved?.name ?? this.label(b.status);
  }

  // ---- Clic sur un lit ----

  protected click(b: PlanBed): void {
    if (b.status === 'occupe' && b.stay) void this.router.navigate(['/hospitalisation/sejour', b.stay.id]);
    else if (b.status === 'libre' && this.canAdmit()) this.openAdmission(b, null);
    else if (b.status === 'reserve' && this.canAdmit() && b.reserved) this.openAdmission(b, { code: b.reserved.code, name: b.reserved.name, age: null, sex: null });
    else if (b.status === 'nettoyage' && this.canEdit()) this.ready(b);
  }

  /** Bloquer (lit libre, motif obligatoire) ou débloquer un lit : un lit bloqué sort de l'occupation. */
  protected askBlock(b: PlanBed, event: Event): void {
    event.stopPropagation();
    this.blockReason.set('');
    this.blocking.set({ bed: b, unblock: b.status === 'bloque' });
  }

  protected confirmBlock(): void {
    const b = this.blocking();
    if (!b || this.busy() || (!b.unblock && this.blockReason().trim().length < 3)) return;
    this.busy.set(true);
    (b.unblock ? this.api.bedUnblock(b.bed.id) : this.api.bedBlock(b.bed.id, this.blockReason().trim())).subscribe({
      next: (p) => { this.busy.set(false); this.plan.set(p); this.blocking.set(null); this.toast.success(b.unblock ? `Lit ${b.bed.code} débloqué.` : `Lit ${b.bed.code} bloqué.`); },
      error: (e) => { this.busy.set(false); this.toast.error(errorText(e)); },
    });
  }

  private ready(b: PlanBed): void {
    this.api.bedReady(b.id).subscribe({
      next: (p) => {
        this.plan.set(p);
        this.toast.success(`Lit ${b.code} prêt (libre).`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  // ---- Glisser-déposer ----

  protected dragStart(b: PlanBed, e: DragEvent): void {
    this.dragged = b;
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  protected dragOver(b: PlanBed, e: DragEvent): void {
    if (b.status === 'libre' && this.dragged) e.preventDefault();
  }

  protected drop(b: PlanBed, e: DragEvent): void {
    e.preventDefault();
    if (this.dragged && b.status === 'libre' && this.canEdit()) {
      this.reason.set(null);
      this.transfer.set({ from: this.dragged, to: b });
    }
    this.dragged = null;
  }

  protected confirmTransfer(): void {
    const t = this.transfer();
    const reason = this.reason();
    if (!t?.from.stay || !reason || this.busy()) return;
    this.busy.set(true);
    this.api.transfer(t.from.stay.id, t.to.id, reason).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.plan.set(r.plan);
        this.transfer.set(null);
        this.toast.success("Transfert enregistré dans l'historique.");
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  // ---- Admission ----

  private openAdmission(bed: PlanBed, patient: Admissible | null): void {
    this.admission.set({ bed, patient });
  }

  /** Le tiroir d'admission (composant partagé avec la visite d'urgences) a admis : le plan se met à jour. */
  protected admitted(e: { plan: HospitalPlan }): void {
    this.plan.set(e.plan);
    this.admission.set(null);
  }
}
