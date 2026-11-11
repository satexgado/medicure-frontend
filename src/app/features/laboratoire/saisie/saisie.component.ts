import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { LabCard, LabDetail, LabResultRow } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText } from '../data/lab.util';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Saisie des résultats : une ligne par paramètre, références selon l'âge et le sexe, drapeaux H/B/C calculés par le serveur. */
@Component({
  selector: 'app-lab-saisie',
  imports: [PatientLinkDirective],
  templateUrl: './saisie.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabSaisieComponent {
  private readonly api = inject(LabService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly code = input<string>();
  /** Étape du tiroir de demande : une seule demande, sans en-tête ni sélecteur. */
  readonly embedded = input(false);
  readonly changed = output<void>();

  protected readonly cards = signal<LabCard[] | null>(null);
  protected readonly picked = signal<string | null>(null);
  protected readonly detail = signal<LabDetail | null>(null);
  protected readonly busy = signal(false);
  protected readonly canModify = computed(() => this.auth.hasPermission(Permission.LaboratoireModifier));

  protected readonly currentCode = computed(() => {
    if (this.embedded()) return this.code() ?? null;
    const list = this.cards() ?? [];
    const wanted = this.picked() ?? this.code();
    return (list.find((c) => c.code === wanted) ?? list[0])?.code ?? null;
  });
  protected readonly complete = computed(() => {
    const d = this.detail();
    return !!d && d.results.length > 0 && d.results.every((r) => (r.value ?? '') !== '');
  });

  constructor() {
    if (!this.embedded()) this.api.entry().subscribe({ next: (l) => this.cards.set(l), error: () => this.cards.set([]) });
    effect(() => {
      const code = this.currentCode();
      untracked(() => {
        if (code) this.api.detail(code).subscribe({ next: (d) => this.detail.set(d), error: (e) => this.toast.error(errorText(e)) });
        else this.detail.set(null);
      });
    });
  }

  protected pick(code: string): void {
    this.picked.set(code);
  }

  /** Enregistrement à chaque validation de champ (touche Entrée ou changement de champ) : rien n'est perdu si l'écran se ferme. */
  protected save(row: LabResultRow, value: string, comment: string): void {
    if (!this.canModify() || (value === (row.value ?? '') && comment === (row.comment ?? ''))) return;
    this.api.saveResult(row.id, value, comment).subscribe({
      next: (d) => {
        this.detail.set(d);
        this.api.refreshCounts();
        this.changed.emit();
      },
      error: (e) => {
        this.toast.error(errorText(e));
        const code = this.currentCode();
        if (code) this.api.detail(code).subscribe((d) => this.detail.set(d));
      },
    });
  }

  protected submit(): void {
    const d = this.detail();
    if (!d || !this.complete() || this.busy()) return;
    this.busy.set(true);
    this.api.submit(d.code).subscribe({
      next: () => {
        this.toast.success(`${d.patient.nom_complet} : résultats en attente de validation.`);
        this.api.refreshCounts();
        this.busy.set(false);
        if (this.embedded()) this.changed.emit();
        else void this.router.navigate(['/laboratoire/suivi'], { queryParams: { demande: d.code, etape: 'validation' } });
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
