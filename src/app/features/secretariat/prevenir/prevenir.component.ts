import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { CallBack } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** « À prévenir par téléphone » : patients sans compte portail dont le rendez-vous a été modifié ou annulé. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-prevenir',
  templateUrl: './prevenir.component.html',
  styleUrl: './prevenir.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrevenirComponent {
  private readonly agenda = inject(AgendaService);
  private readonly panel = inject(BookingPanelService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly Permission = Permission;
  protected readonly rows = signal<CallBack[] | null>(null);
  protected readonly failed = signal(false);

  constructor() {
    effect(() => {
      this.panel.version();
      untracked(() => this.load());
    });
  }

  protected done(c: CallBack): void {
    this.agenda.callBackDone(c.id).subscribe({
      next: () => this.load(),
      error: (e: HttpErrorResponse) => this.toast.error(e.error?.message ?? "L'action n'a pas abouti."),
    });
  }

  private load(): void {
    this.agenda.callBacks().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.agenda.callbackCount.set(r.filter((c) => !c.done).length);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }
}
