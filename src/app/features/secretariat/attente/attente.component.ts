import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/date.util';
import { dayShort } from '../../../core/utils/time.util';
import { FreedSlot, WaitingEntry } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Liste d'attente : patients souhaitant un créneau plus tôt, et créneaux libérés proposés automatiquement. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-attente',
  templateUrl: './attente.component.html',
  styleUrl: './attente.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttenteComponent {
  private readonly agenda = inject(AgendaService);
  private readonly panel = inject(BookingPanelService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly Permission = Permission;
  protected readonly formatDate = formatDate;
  protected readonly entries = signal<WaitingEntry[] | null>(null);
  protected readonly freed = signal<FreedSlot[]>([]);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      this.panel.version();
      untracked(() => this.load());
    });
  }

  protected label(f: FreedSlot): string {
    return `${dayShort(f.date)} à ${f.start} · ${f.practitioner.short_name}`;
  }

  /** Ouvre la réservation pré-remplie pour le patient proposé : créneau, médecin et patient déjà choisis. */
  protected book(f: FreedSlot): void {
    const m = f.match;
    if (!m) return;
    this.panel.openNew({
      practitionerId: f.practitioner.id, date: f.date, start: f.start, freedSlotId: f.id,
      patient: { code: m.patient.code, nom_complet: m.patient.nom_complet, age: null, telephone: m.patient.telephone, compte_portail: m.patient.compte_portail },
    });
  }

  protected dismiss(f: FreedSlot): void {
    this.agenda.dismissFreed(f.id).subscribe({ next: () => this.load(), error: (e) => this.fail(e) });
  }

  protected remove(e: WaitingEntry): void {
    this.agenda.removeWaiting(e.id).subscribe({ next: () => this.load(), error: (err) => this.fail(err) });
  }

  private load(): void {
    this.agenda.waitingList().subscribe({
      next: (r) => {
        this.entries.set(r.entries);
        this.freed.set(r.freed);
        this.agenda.waitingCount.set(r.entries.length);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }

  private fail(e: HttpErrorResponse): void {
    this.toast.error(e.error?.message ?? "L'action n'a pas abouti.");
  }
}
