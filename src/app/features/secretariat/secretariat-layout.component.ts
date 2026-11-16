import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AgendaService } from './data/agenda.service';
import { BookingPanelService } from './data/booking-panel.service';
import { SectionTabsComponent } from '../../shared/ui/section-tabs/section-tabs.component';

/**
 * Gabarit commun des écrans du secrétariat. Le panneau latéral de réservation est monté dans la coque (disponible partout) :
 * ici, la page lui laisse sa place (marge de 440 px) seulement sur grand écran (≥ 1600 px) ; sinon il recouvre la liste.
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
    /* Le panneau (440 px) ne pousse la liste que si elle garde au moins ~900 px (écran large) ; en dessous il la recouvre au lieu de l'écraser
       (colonnes qui se chevauchent, noms coupés à un mot par ligne à 1366 px). */
    @media (min-width: 1600px) { .sec--panel { padding-right: 440px; } }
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
