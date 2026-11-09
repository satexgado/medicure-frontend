import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PortalNotification } from '../data/portal.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Notifications : messages administratifs (jamais d'information médicale) ; les ouvrir les marque comme lues. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-notifications',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      @for (n of rows(); track n.id) {
        <article class="pt-card pt-notif" [class.pt-notif--new]="!n.read">
          <mc-icon [name]="n.icon" aria-hidden="true"></mc-icon>
          <span><strong>{{ n.text }}</strong><small>{{ n.when }}</small></span>
        </article>
      } @empty {
        @if (rows() !== null) { <p class="pt-empty">Aucune notification.</p> }
      }
      <p class="pt-muted">Les notifications ne contiennent jamais d'information médicale.</p>
    </div>
  `,
})
export class PortailNotificationsComponent {
  private readonly portal = inject(PortalService);
  protected readonly rows = signal<PortalNotification[] | null>(null);

  constructor() {
    this.portal.notifications().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.portal.unread.set(0); // le serveur les a marquées lues
      },
      error: () => this.rows.set([]),
    });
  }
}
