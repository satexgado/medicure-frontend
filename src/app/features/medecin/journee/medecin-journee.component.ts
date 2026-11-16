import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { dayLong, durationText } from '../../../core/utils/time.util';
import { CriticalResult, DayRow, DoctorAlerts, DoctorDay } from '../data/medical.model';
import { MedicalService } from '../data/medical.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const REFRESH_MS = 60_000;

/** « Mes patients du jour » : file du médecin, appel du patient suivant, alertes (résultat critique, résultats reçus, soin en retard). */
@Component({
  selector: 'app-medecin-journee',
  imports: [PatientLinkDirective, IconComponent, RouterLink],
  templateUrl: './medecin-journee.component.html',
  styleUrl: './medecin-journee.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MedecinJourneeComponent {
  private readonly api = inject(MedicalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly day = signal<DoctorDay | null>(null);
  protected readonly alerts = signal<DoctorAlerts | null>(null);
  protected readonly error = signal<'noprofile' | 'failed' | null>(null);
  protected readonly calling = signal(false);

  protected readonly heading = computed(() => {
    const d = this.day();
    return d ? `${dayLong(d.now.date)} · ${d.now.time}` : '';
  });
  protected readonly identity = computed(() => {
    const p = this.day()?.practitioner;
    return p ? `${p.name} · ${p.specialty}${p.room ? ' · ' + p.room : ''}` : '';
  });

  constructor() {
    this.load();
    const timer = setInterval(() => this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected rowClass(r: DayRow): string {
    return r.tone === 'neutral' ? 'status' : `status status--${r.tone}`;
  }

  protected waitLabel(r: DayRow): string {
    return r.wait_minutes !== null && ['Arrivé', 'En attente'].includes(r.status) ? `attend ${durationText(r.wait_minutes)}` : '';
  }

  protected isLongWait(r: DayRow): boolean {
    return (r.wait_minutes ?? 0) >= 30 && ['Arrivé', 'En attente'].includes(r.status);
  }

  /** Ouvre le dossier du patient ; « Démarrer la consultation » s'y fait en connaissant le rendez-vous du jour. */
  protected open(r: DayRow): void {
    void this.router.navigate(['/medecin/patient', r.patient.code], { queryParams: { rdv: r.appointment_id } });
  }

  protected callNext(): void {
    if (this.calling()) return;
    this.calling.set(true);
    this.api.callNext().subscribe({
      next: (r) => {
        this.calling.set(false);
        // Un seul geste : le numéro est affiché sur l'écran de la salle d'attente (sans nom) ; sans numéro, l'appel du médecin reste valable.
        this.toast.success(r.ticket ? `Numéro ${r.ticket} appelé : ${r.patient.nom_complet} en ${r.room ?? 'salle'}.` : `${r.patient.nom_complet} appelé(e) en ${r.room ?? 'salle'}.`);
        void this.router.navigate(['/medecin/patient', r.patient.code], { queryParams: { rdv: r.appointment_id } });
      },
      error: (e: HttpErrorResponse) => {
        this.calling.set(false);
        this.toast.error(e.error?.message ?? "L'appel n'a pas abouti.");
      },
    });
  }

  protected acknowledge(c: CriticalResult): void {
    this.api.acknowledge(c.id).subscribe({
      next: (r) => {
        this.toast.success(`Réception du résultat critique tracée à ${r.acknowledged_at}.`);
        this.load();
      },
      error: (e: HttpErrorResponse) => this.toast.error(e.error?.message ?? "L'accusé de réception n'a pas abouti."),
    });
  }

  protected openCritical(c: CriticalResult): void {
    void this.router.navigate(['/medecin/patient', c.patient.code]);
  }

  private load(): void {
    this.api.day().subscribe({
      next: (d) => {
        this.day.set(d);
        this.error.set(null);
      },
      error: (e: HttpErrorResponse) => this.error.set(e.status === 403 ? 'noprofile' : 'failed'),
    });
    this.api.alerts().subscribe({
      next: (a) => {
        this.alerts.set(a);
        this.api.pendingCritical.set(a.pending_critical);
        this.api.lateCare.set(a.late_care_count);
      },
      error: () => undefined,
    });
  }
}
