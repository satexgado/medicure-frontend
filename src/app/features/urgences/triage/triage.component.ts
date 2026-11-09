import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ErVisitView, LEVEL_STYLE } from '../data/er.model';
import { ErService } from '../data/er.service';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const VITALS = [
  { key: 'ta', label: 'TA' }, { key: 'fc', label: 'FC' }, { key: 'spo', label: 'SpO2' }, { key: 't', label: 'T°' }, { key: 'fr', label: 'FR' }, { key: 'eva', label: 'Douleur' },
];

/** Triage : niveau de gravité (5 niveaux avec délai), constantes de triage, box. Le niveau est la seule saisie obligatoire. */
@Component({
  selector: 'app-er-triage',
  imports: [PatientLinkDirective],
  templateUrl: './triage.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TriageComponent {
  readonly id = input.required<string>();

  private readonly api = inject(ErService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly styles = LEVEL_STYLE;
  protected readonly vitalFields = VITALS;
  protected readonly visit = signal<ErVisitView | null>(null);
  protected readonly level = signal<number | null>(null);
  protected readonly box = signal<string | null>(null);
  protected readonly vitals = signal<Partial<Record<string, string>>>({});
  protected readonly busy = signal(false);
  protected readonly canTriage = computed(() => this.auth.hasPermission(Permission.UrgencesModifier));

  constructor() {
    effect(() => {
      this.api.visit(Number(this.id())).subscribe({
        next: (v) => {
          this.visit.set(v);
          this.level.set(v.level);
          this.box.set(v.box);
          this.vitals.set(v.vitals ?? {});
        },
        error: () => void this.router.navigate(['/urgences/tableau']),
      });
    });
  }

  protected setVital(key: string, value: string): void {
    this.vitals.update((v) => ({ ...v, [key]: value }));
  }

  protected save(): void {
    const v = this.visit();
    const level = this.level();
    if (!v || level === null || this.busy()) return;
    this.busy.set(true);
    this.api.triage(v.id, level, this.box(), this.vitals() as Record<string, string>).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(`Triage niveau ${level} (${r.level_label}) enregistré.`);
        void this.router.navigate(['/urgences/tableau']);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
