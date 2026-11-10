import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AgendaService } from './data/agenda.service';
import { BookingPanelService } from './data/booking-panel.service';
import { SectionTabsComponent } from '../../shared/ui/section-tabs/section-tabs.component';

/**
 * Gabarit commun des écrans du secrétariat. Le panneau latéral de réservation est monté dans la coque (disponible partout) :
 * ici, la page lui laisse seulement sa place (marge de 440 px) quand il est ouvert.
 */
@Component({
  selector: 'app-secretariat-layout',
  imports: [RouterOutlet, SectionTabsComponent],
  template: `
    <div class="sec" [class.sec--panel]="panel.state() !== null">
      <mc-section-tabs [paths]="tabs" label="Rendez-vous" />
      <router-outlet />
    </div>
  `,
  styles: `
    .sec--panel { padding-right: 440px; }
    @media (max-width: 1100px) { .sec--panel { padding-right: 0; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SecretariatLayoutComponent {
  protected readonly panel = inject(BookingPanelService);
  protected readonly tabs = ['/secretariat/journee', '/secretariat/agenda', '/secretariat/attente', '/secretariat/prevenir'];

  constructor() {
    const agenda = inject(AgendaService);
    // Pastilles du menu : recalculées à l'arrivée sur l'écran puis après chaque changement (annulation, déplacement…).
    effect(() => {
      this.panel.version();
      untracked(() => agenda.refreshCounts());
    });
  }
}
