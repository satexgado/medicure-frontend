import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { dayLong, dayShort, durationText, localToday } from '../../../core/utils/time.util';
import { Appointment, AppointmentStatus, Practitioner } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { statusClass } from '../data/appointment.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { TicketPrintComponent } from '../../../shared/ui/ticket-print/ticket-print.component';

const STATUS_FILTERS: ('Tous' | AppointmentStatus)[] = ['Tous', 'Prévu', 'Arrivé', 'En attente', 'En consultation', 'Terminé', 'Absent'];
const REFRESH_MS = 60_000;

/** Écran « Ma journée » : file des patients du jour, arrivées, absences et priorités. */
@Component({
  imports: [PatientLinkDirective, IconComponent, TicketPrintComponent, ConfirmModalComponent],
  selector: 'app-journee',
  templateUrl: './journee.component.html',
  styleUrl: './journee.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JourneeComponent {
  private readonly agenda = inject(AgendaService);
  private readonly panel = inject(BookingPanelService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  /** Numéro du ticket affiché pour impression (« Appel en salle ») ; null : fermé. */
  protected readonly ticket = signal<string | null>(null);

  protected readonly Permission = Permission;
  protected readonly statusClass = statusClass;
  protected readonly filters = STATUS_FILTERS;

  protected readonly appointments = signal<Appointment[] | null>(null);
  protected readonly practitioners = signal<Practitioner[]>([]);
  protected readonly now = signal<{ date: string; time: string }>({ date: localToday(), time: '' });
  protected readonly statusFilter = signal<'Tous' | AppointmentStatus>('Tous');
  protected readonly doctorFilter = signal<number | 'all'>('all');
  protected readonly failed = signal(false);
  /** Demandes de rendez-vous venues du portail, toutes dates à venir. */
  protected readonly requests = signal<Appointment[]>([]);
  protected readonly dayShort = dayShort;

  protected readonly heading = computed(() => `${dayLong(this.now().date)}${this.now().time ? ' · ' + this.now().time : ''}`);
  private readonly byDoctor = computed(() =>
    (this.appointments() ?? []).filter((a) => this.doctorFilter() === 'all' || a.practitioner.id === this.doctorFilter()),
  );
  protected readonly counts = computed(() => {
    const list = this.byDoctor();
    return Object.fromEntries(STATUS_FILTERS.map((s) => [s, s === 'Tous' ? list.length : list.filter((a) => a.status === s).length]));
  });
  protected readonly queue = computed(() =>
    this.byDoctor()
      .filter((a) => this.statusFilter() === 'Tous' || a.status === this.statusFilter())
      // Prioritaires d'abord, puis par heure de rendez-vous.
      .sort((a, b) => Number(b.priority) - Number(a.priority) || a.start.localeCompare(b.start)),
  );

  constructor() {
    this.agenda.practitioners().subscribe((p) => this.practitioners.set(p));

    // Rechargement au démarrage, après chaque changement (panneau, actions) et chaque minute (attentes, retards).
    effect(() => {
      this.panel.version();
      untracked(() => this.load());
    });
    const timer = setInterval(() => this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected newAppointment(): void {
    this.panel.openNew({ practitionerId: this.doctorFilter() === 'all' ? undefined : this.doctorFilter() as number });
  }

  protected confirm(a: Appointment): void {
    this.act(this.agenda.confirm(a.id), `Rendez-vous de ${a.patient.nom_complet} confirmé : le patient en est averti.`);
  }

  /** Arrivée refusée « en douceur » (409) : le patient est déjà au bloc, en salle de naissance ou hospitalisé ; on demande confirmation. */
  protected readonly arrivalWarning = signal<{ appointment: Appointment; message: string } | null>(null);

  protected arrive(a: Appointment, confirm = false): void {
    this.arrivalWarning.set(null);
    this.agenda.arrive(a.id, confirm).subscribe({
      next: () => {
        this.toast.success(`${a.patient.nom_complet} marqué arrivé à ${this.now().time || 'maintenant'}.`);
        this.load();
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 409 && Array.isArray(e.error?.warnings)) this.arrivalWarning.set({ appointment: a, message: e.error.message });
        else this.toast.error(e.error?.message ?? "L'action n'a pas abouti.");
      },
    });
  }

  protected absent(a: Appointment): void {
    this.act(this.agenda.absent(a.id), `${a.patient.nom_complet} marqué absent.`);
  }

  protected priority(a: Appointment): void {
    this.act(this.agenda.togglePriority(a.id));
  }

  protected readonly duration = durationText;

  protected waitLabel(a: Appointment): string {
    if (a.wait_minutes !== null) return `attend depuis ${durationText(a.wait_minutes)}`;
    return a.status === 'En consultation' ? 'en cours' : '—';
  }

  protected isLongWait(a: Appointment): boolean {
    return a.wait_minutes !== null && a.wait_minutes >= 30;
  }

  private act(request: ReturnType<AgendaService['arrive']>, message?: string): void {
    request.subscribe({
      next: () => {
        if (message) this.toast.success(message);
        this.load();
      },
      error: (e: HttpErrorResponse) => this.toast.error(e.error?.message ?? "L'action n'a pas abouti."),
    });
  }

  private load(): void {
    const today = localToday();
    this.agenda.agenda(today, today).subscribe({
      next: (r) => {
        this.now.set(r.now);
        // La file du jour suit la date du serveur (référence), pas celle du poste.
        this.appointments.set(r.appointments.filter((a) => a.date === r.now.date));
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
    this.agenda.toConfirm().subscribe({
      next: (r) => {
        this.requests.set(r);
        this.agenda.toConfirmCount.set(r.length);
      },
      error: () => this.requests.set([]),
    });
  }
}
