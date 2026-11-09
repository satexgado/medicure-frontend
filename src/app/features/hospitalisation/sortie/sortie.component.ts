import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { StayStep, StayView } from '../data/hospital.model';
import { HospitalService } from '../data/hospital.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const ICONS: Record<string, string> = { cr: 'description', ordo: 'medication', rdv: 'event', bill: 'receipt_long' };
const HINTS: Record<string, string> = {
  cr: 'À relire et signer (au moins quelques lignes)', ordo: 'Traitements de sortie, ou « Aucun traitement »', rdv: 'Contrôle avec le médecin responsable', bill: 'Forfait journalier et actes depuis l\'admission',
};

/** Sortie du patient en quatre étapes obligatoires ; la facture du séjour se calcule à droite ; la sortie met le lit en nettoyage. */
@Component({
  selector: 'app-hospital-discharge',
  imports: [PatientLinkDirective, IconComponent, RouterLink],
  templateUrl: './sortie.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SortieComponent {
  readonly id = input.required<string>();

  private readonly api = inject(HospitalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly icons = ICONS;
  protected readonly hints = HINTS;
  protected readonly stay = signal<StayView | null>(null);
  protected readonly open = signal<string | null>(null);
  protected readonly draft = signal('');
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.HospitalisationModifier));
  protected readonly canValidate = computed(() => this.auth.hasPermission(Permission.HospitalisationValider));
  protected readonly allDone = computed(() => !!this.stay()?.steps.every((s) => s.done));

  constructor() {
    effect(() => {
      this.api.stay(Number(this.id())).subscribe({ next: (s) => this.stay.set(s), error: () => void this.router.navigate(['/hospitalisation/plan']) });
    });
  }

  /** Ouvre l'étape : la saisie démarre avec ce qui existe, ou la proposition (rendez-vous à 7 jours). L'étape « facture » se confirme d'un clic. */
  protected start(step: StayStep): void {
    if (step.key === 'bill') return this.save(step, null);
    this.draft.set(step.value ?? (step.key === 'rdv' ? (this.stay()?.follow_up_default ?? '') : ''));
    this.open.set(step.key);
  }

  protected save(step: StayStep, value: string | null): void {
    const s = this.stay();
    if (!s || this.busy()) return;
    this.busy.set(true);
    this.api.step(s.id, step.key, value).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.stay.set(r);
        this.open.set(null);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected confirm(): void {
    const s = this.stay();
    if (!s || this.busy()) return;
    if (!this.allDone()) return this.toast.error('Terminez les 4 étapes avant de valider la sortie.');
    this.busy.set(true);
    this.api.discharge(s.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(`Sortie validée. Facture envoyée à la caisse, lit ${s.bed?.code} en nettoyage.`);
        void this.router.navigate(['/hospitalisation/plan']);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
