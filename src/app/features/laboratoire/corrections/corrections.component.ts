import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { LabDetail, LabResultRow } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Correction d'un résultat publié : motif obligatoire, ancienne valeur barrée et conservée, prescripteur averti. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-lab-corrections',
  templateUrl: './corrections.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabCorrectionsComponent {
  private readonly api = inject(LabService);
  private readonly toast = inject(ToastService);

  readonly code = input<string>();
  readonly embedded = input(false);
  readonly changed = output<void>();

  protected readonly rows = signal<LabDetail[] | null>(null);
  protected readonly picked = signal<string | null>(null);
  protected readonly editing = signal<number | null>(null);
  protected readonly value = signal('');
  protected readonly reason = signal('');
  protected readonly busy = signal(false);
  protected readonly log = signal<string[]>([]);

  protected readonly current = computed(() => {
    const list = this.rows() ?? [];
    const wanted = this.picked() ?? this.code();
    return list.find((r) => r.code === wanted) ?? (this.embedded() ? null : (list[0] ?? null));
  });
  protected readonly canPublish = computed(() => this.value().trim() !== '' && this.reason().trim().length >= 3 && !this.busy());

  constructor() {
    this.api.published().subscribe({ next: (r) => this.rows.set(r), error: () => this.rows.set([]) });
  }

  protected pick(code: string): void {
    this.picked.set(code);
    this.editing.set(null);
  }

  protected edit(r: LabResultRow): void {
    this.editing.set(r.id);
    this.value.set(r.value ?? '');
    this.reason.set('');
  }

  protected publish(): void {
    const id = this.editing();
    const cur = this.current();
    if (id === null || !cur || !this.canPublish()) return;
    const row = cur.results.find((r) => r.id === id);
    const reason = this.reason().trim();
    this.busy.set(true);
    this.api.correct(id, this.value().trim(), reason).subscribe({
      next: (d) => {
        this.busy.set(false);
        this.rows.update((l) => (l ?? []).map((x) => (x.code === d.code ? d : x)));
        this.editing.set(null);
        this.log.update((l) => [`${d.presc} notifié à ${new Date().toTimeString().slice(0, 5)} : ${row?.label} corrigé pour ${d.patient.nom_complet} (${reason}).`, ...l]);
        this.toast.success('Correction publiée. Ancienne valeur conservée.');
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
