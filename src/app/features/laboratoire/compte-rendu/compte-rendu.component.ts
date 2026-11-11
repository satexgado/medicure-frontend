import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { openBlob } from '../../../core/utils/download.util';
import { LabDetail, LabReport } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Compte rendu d'analyses : aperçu A4 d'une demande validée, impression / PDF. */
@Component({
  imports: [IconComponent],
  selector: 'app-lab-compte-rendu',
  templateUrl: './compte-rendu.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabCompteRenduComponent {
  private readonly api = inject(LabService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly code = input<string>();
  readonly embedded = input(false);
  readonly changed = output<void>();

  protected readonly list = signal<LabDetail[] | null>(null);
  protected readonly picked = signal<string | null>(null);
  protected readonly report = signal<LabReport | null>(null);
  protected readonly busy = signal(false);
  protected readonly canTransmit = computed(() => this.auth.hasPermission(Permission.LaboratoireValider));
  /** Validé mais pas encore transmis au prescripteur. */
  protected readonly toTransmit = computed(() => (this.list() ?? []).find((r) => r.code === this.currentCode())?.stage === 5);
  protected readonly canExport = computed(() => this.auth.hasPermission(Permission.LaboratoireExporter));
  protected readonly currentCode = computed(() => {
    const rows = this.list() ?? [];
    const wanted = this.picked() ?? this.code();
    return (rows.find((r) => r.code === wanted) ?? (this.embedded() ? null : rows[0]))?.code ?? null;
  });

  constructor() {
    this.api.published().subscribe({ next: (r) => this.list.set(r), error: () => this.list.set([]) });
    effect(() => {
      const code = this.currentCode();
      untracked(() => {
        if (code) this.api.report(code).subscribe({ next: (r) => this.report.set(r), error: (e) => this.toast.error(errorText(e)) });
        else this.report.set(null);
      });
    });
  }

  /** Transmet le résultat validé au prescripteur (même appel que le bouton du tableau de suivi). */
  protected transmit(): void {
    const code = this.currentCode();
    if (!code || this.busy()) return;
    this.busy.set(true);
    this.api.transmit(code).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Résultats transmis au prescripteur.');
        this.api.published().subscribe({ next: (r) => this.list.set(r), error: () => undefined });
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected pick(code: string): void {
    this.picked.set(code);
  }

  protected print(): void {
    const code = this.currentCode();
    if (!code || this.busy()) return;
    this.busy.set(true);
    this.api.reportPdf(code).subscribe({
      next: (blob) => {
        this.busy.set(false);
        openBlob(blob);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
