import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { TabsScrollDirective } from '../../../shared/ui/tabs-scroll/tabs-scroll.directive';
import { CLINICAL_TABS, ClinicalRow, StayView } from '../data/hospital.model';
import { HospitalService } from '../data/hospital.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const TONE: Record<string, string> = { primary: 'primary', success: 'success', warning: 'warning', critical: 'danger', neutral: '' };

/** Dossier de séjour : identité, lit, jour, responsable, allergie ; onglets cliniques (droit « dossier médical » requis) ; accès à la sortie. */
@Component({
  selector: 'app-hospital-stay',
  imports: [PatientLinkDirective, IconComponent, RouterLink, TabsScrollDirective],
  templateUrl: './sejour.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SejourComponent {
  /** Identifiant du séjour (paramètre de route). */
  readonly id = input.required<string>();

  private readonly api = inject(HospitalService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly tabs = CLINICAL_TABS;
  protected readonly tone = TONE;
  protected readonly stay = signal<StayView | null>(null);
  protected readonly tab = signal<(typeof CLINICAL_TABS)[number]['key']>('presc');
  protected readonly rows = signal<ClinicalRow[] | null>(null);
  protected readonly canClinical = computed(() => this.auth.hasPermission(Permission.DossierMedicalVoir));
  protected readonly canPrescribe = computed(() => this.auth.hasPermission(Permission.HospitalisationModifier) && this.auth.hasPermission(Permission.PrescriptionsSoinsCreer) && this.canClinical());
  protected readonly prescribeError = signal('');
  protected readonly canDischarge = computed(() => this.auth.hasPermission(Permission.HospitalisationModifier) || this.auth.hasPermission(Permission.HospitalisationValider));

  /** Prescrire pendant le séjour : ouvre la consultation de séjour (médecin responsable seulement, le serveur le vérifie) puis l'écran de consultation habituel. */
  protected prescribe(): void {
    this.prescribeError.set('');
    this.api.stayConsultation(Number(this.id())).subscribe({
      next: (r) => void this.router.navigate(['/medecin/patient', r.patient_code, 'consultation', r.consultation_id]),
      error: (e) => this.prescribeError.set(e.error?.message ?? 'La prescription n’a pas pu être ouverte.'),
    });
  }

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.api.stay(id).subscribe({ next: (s) => this.stay.set(s), error: () => void this.router.navigate(['/hospitalisation/plan']) });
    });
    effect(() => {
      const id = Number(this.id());
      const tab = this.tab();
      if (!this.canClinical()) return;
      this.rows.set(null);
      this.api.clinical(id, tab).subscribe({ next: (r) => this.rows.set(r), error: () => this.rows.set([]) });
    });
  }
}
