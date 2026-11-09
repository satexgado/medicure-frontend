import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/date.util';
import { ChronologyEvent } from '../data/medical.model';
import { MedicalService } from '../data/medical.service';
import { PatientFileStore } from '../data/patient-file.store';
import { sparkline } from '../data/sparkline.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const FILTERS = [
  { label: 'Tout', kind: null },
  { label: 'Consultations', kind: 'Consultation' },
  { label: 'Hospitalisations', kind: 'Hospitalisation' },
  { label: 'Résultats', kind: 'Résultat' },
  { label: 'Comptes rendus', kind: 'Compte rendu' },
] as const;

const KIND_VIEW: Record<ChronologyEvent['kind'], { icon: string; tone: string }> = {
  Consultation: { icon: 'stethoscope', tone: 'primary' },
  Résultat: { icon: 'lab_profile', tone: 'info' },
  'Compte rendu': { icon: 'description', tone: 'neutral' },
  Hospitalisation: { icon: 'bed', tone: 'warning' },
};

/** Dossier patient : antécédents, traitements, constantes, chronologie filtrable, démarrage de la consultation. */
@Component({
  imports: [IconComponent],
  selector: 'app-dossier',
  templateUrl: './dossier.component.html',
  styleUrl: './dossier.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DossierComponent {
  private readonly api = inject(MedicalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(PatientFileStore);
  protected readonly auth = inject(AuthService);

  /** Rendez-vous du jour d'où l'on vient (paramètre `?rdv=`) : relie la consultation à ce rendez-vous. */
  readonly rdv = input<string | undefined>();

  protected readonly Permission = Permission;
  protected readonly formatDate = formatDate;
  protected readonly filters = FILTERS;
  protected readonly kindView = KIND_VIEW;
  protected readonly starting = signal(false);

  protected readonly file = this.store.file;
  protected readonly vitals = computed(() => {
    const f = this.file();
    const latest = f?.vitals.latest;
    if (!f || !latest) return [];
    const s = f.vitals.series;
    const num = (n: number | null) => (n === null ? '—' : String(n).replace('.', ','));
    return [
      { label: 'Tension (cmHg)', value: latest.systolic !== null ? `${num(latest.systolic)}/${num(latest.diastolic)}` : '—', warn: !!latest.flags.blood_pressure, points: sparkline(s.tension) },
      { label: 'Pouls (bpm)', value: num(latest.pulse), warn: !!latest.flags.pulse, points: sparkline(s.pouls) },
      { label: 'Température (°C)', value: num(latest.temperature), warn: !!latest.flags.temperature, points: sparkline(s.temperature) },
      { label: 'Poids (kg)', value: num(latest.weight_kg), warn: false, points: sparkline(s.poids) },
    ];
  });

  protected start(): void {
    const f = this.file();
    if (!f || this.starting()) return;
    if (f.open_consultation_id) {
      this.openConsultation(f.open_consultation_id);
      return;
    }
    this.starting.set(true);
    const appointmentId = this.rdv() ? Number(this.rdv()) : undefined;
    this.api.start(f.patient.code, appointmentId).subscribe({
      next: (c) => this.openConsultation(c.id),
      error: (e: HttpErrorResponse) => {
        this.starting.set(false);
        this.toast.error(e.error?.message ?? "La consultation n'a pas pu démarrer.");
      },
    });
  }

  private openConsultation(id: number): void {
    const code = this.file()?.patient.code;
    if (code) void this.router.navigate(['/medecin/patient', code, 'consultation', id]);
  }
}
