import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { openBlob } from '../../../../core/utils/download.util';
import { Drug, PrescriptionEvent, PrescriptionLine } from '../../data/medical.model';
import { MedicalService } from '../../data/medical.service';
import { ConsultationStore } from '../consultation.store';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { MissingRightComponent } from '../../../../shared/ui/missing-right/missing-right.component';

/** Onglet « Ordonnance » : ajout depuis le catalogue, alerte allergie non bloquante, historique après validation. */
@Component({
  imports: [MissingRightComponent, IconComponent],
  selector: 'app-ordo-tab',
  templateUrl: './ordo-tab.component.html',
  styleUrl: './ordo-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdoTabComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly api = inject(MedicalService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly Permission = Permission;
  protected readonly drugs = signal<Drug[]>([]);
  protected readonly editingId = signal<number | null>(null);
  protected readonly draft = signal('');
  /** Motif saisi par ligne pour maintenir une prescription malgré l'alerte allergie. */
  protected readonly reasons = signal<Record<number, string>>({});

  protected readonly c = this.store.data;
  protected readonly lines = computed(() => this.c()?.prescription.lines.filter((l) => l.status === 'active') ?? []);
  protected readonly validated = computed(() => this.c()?.prescription.validated_at ?? null);
  protected readonly canAdd = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsCreer));
  protected readonly canEdit = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsModifier));
  protected readonly canValidate = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsValider));

  /** Le catalogue de médicaments est refusé (403) : on le dit au lieu d'afficher un catalogue vide. */
  protected readonly forbidden = signal(false);

  constructor() {
    this.api.drugs().subscribe({ next: (d) => this.drugs.set(d), error: (e: { status?: number }) => this.forbidden.set(e.status === 403) });
  }

  protected edit(l: PrescriptionLine): void {
    this.editingId.set(l.id);
    this.draft.set(l.posologie);
  }

  protected save(l: PrescriptionLine): void {
    this.editingId.set(null);
    if (this.draft().trim() && this.draft().trim() !== l.posologie) this.store.updatePosology(l, this.draft());
  }

  protected reasonOf(l: PrescriptionLine): string {
    return this.reasons()[l.id] ?? '';
  }

  protected setReason(l: PrescriptionLine, value: string): void {
    this.reasons.update((r) => ({ ...r, [l.id]: value }));
  }

  protected override(l: PrescriptionLine): void {
    const reason = (this.reasons()[l.id] ?? '').trim();
    if (!reason) {
      this.toast.error('Indiquez un motif pour maintenir la prescription.');
      return;
    }
    this.store.override(l, reason);
  }

  protected print(): void {
    const id = this.c()?.id;
    if (!id) return;
    this.api.prescriptionPdf(id).subscribe({
      next: openBlob,
      error: () => this.toast.error("L'ordonnance n'a pas pu être générée."),
    });
  }

  /** Ligne d'historique : « 09:41 · posologie ancienne → nouvelle · Dr … » ou le message pour les autres événements. */
  protected eventText(e: PrescriptionEvent): string {
    return e.kind === 'posologie' ? `${e.when} · posologie` : `${e.when} · ${e.message ?? ''}`;
  }
}
