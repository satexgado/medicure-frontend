import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { LabDetail, ValidationOutcome } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Validation signée par lot ; un résultat critique passe d'abord par l'appel tracé du prescripteur. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-lab-validation',
  templateUrl: './validation.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabValidationComponent {
  private readonly api = inject(LabService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly code = input<string>();
  /** Étape du tiroir de demande : une seule demande. Sans cela, c'est le mode « Valider un lot » du tableau de suivi. */
  readonly embedded = input(false);
  readonly changed = output<void>();

  protected readonly rows = signal<LabDetail[] | null>(null);
  protected readonly selected = signal<Set<string>>(new Set());
  protected readonly pin = signal('');
  protected readonly busy = signal(false);
  /** Demandes critiques en attente de l'appel tracé : la première est affichée dans la fenêtre d'alerte. */
  protected readonly callQueue = signal<string[]>([]);
  protected readonly reached = signal('');
  protected readonly callAt = signal('');

  protected readonly canValidate = computed(() => this.auth.hasPermission(Permission.LaboratoireValider));
  protected readonly chosen = computed(() => (this.rows() ?? []).filter((r) => this.selected().has(r.code)));
  protected readonly ready = computed(() => this.chosen().length > 0 && this.pin().length >= 4 && !this.busy());
  protected readonly label = computed(() => (this.chosen().length > 1 ? `Valider la sélection (${this.chosen().length})` : 'Valider et signer'));
  protected readonly alert = computed(() => {
    const code = this.callQueue()[0];
    const row = (this.rows() ?? []).find((r) => r.code === code);
    const x = row?.results.find((r) => r.critical);
    return row && x ? { row, x } : null;
  });

  constructor() {
    this.load(true);
  }

  private load(initial = false): void {
    this.api.validation().subscribe({
      next: (all) => {
        const rows = this.embedded() ? all.filter((r) => r.code === this.code()) : all;
        this.rows.set(rows);
        if (initial) {
          const wanted = this.code();
          this.selected.set(new Set(wanted && rows.some((r) => r.code === wanted) ? [wanted] : rows.length ? [rows[0].code] : []));
        } else {
          this.selected.update((s) => new Set([...s].filter((c) => rows.some((r) => r.code === c))));
        }
        this.api.refreshCounts();
      },
      error: () => this.rows.set([]),
    });
  }

  protected toggle(code: string): void {
    this.selected.update((s) => {
      const next = new Set(s);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  protected setPin(value: string): void {
    this.pin.set(value.replace(/\D/g, '').slice(0, 6));
  }

  protected validate(): void {
    if (!this.ready()) return;
    this.send(this.chosen().map((r) => r.code), {});
  }

  /** Appel tracé : valide et transmet la demande critique avec le nom de la personne jointe. */
  protected confirmCall(): void {
    const code = this.callQueue()[0];
    const who = this.reached().trim();
    if (!code || !who || this.busy()) return;
    this.send([code], { [code]: who });
  }

  protected later(): void {
    this.callQueue.set([]);
    this.reached.set('');
  }

  private send(codes: string[], calls: Record<string, string>): void {
    this.busy.set(true);
    this.api.validate(codes, this.pin(), calls).subscribe({
      next: (out) => {
        this.busy.set(false);
        this.afterValidation(out, calls);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  private afterValidation(out: ValidationOutcome, calls: Record<string, string>): void {
    const plain = out.validated.filter((c) => !out.transmitted.includes(c));
    if (out.transmitted.length) {
      this.toast.success(`Appel tracé (${Object.values(calls)[0]}). Résultat validé et transmis.`);
    } else if (plain.length) {
      this.toast.success(`${plain.length} demande${plain.length > 1 ? 's' : ''} validée${plain.length > 1 ? 's' : ''} et signée${plain.length > 1 ? 's' : ''}.`);
    }
    for (const r of out.rejected) this.toast.error(`${r.code} : ${r.reason}`);

    // Les demandes critiques restantes attendent l'appel tracé ; sinon le code de signature est effacé.
    const queue = [...this.callQueue().filter((c) => !out.transmitted.includes(c)), ...out.pending_call.filter((c) => !this.callQueue().includes(c))];
    this.callQueue.set(queue);
    this.reached.set('');
    this.callAt.set(new Date().toTimeString().slice(0, 5));
    if (!queue.length) this.pin.set('');
    this.load();
    this.changed.emit();
  }
}
