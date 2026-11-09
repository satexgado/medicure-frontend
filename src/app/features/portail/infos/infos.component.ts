import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PortalInfo } from '../data/portal.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Informations pratiques : adresse, horaires (ceux de l'agenda), spécialités, contacts, appel direct. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-infos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (info(); as i) {
      <div class="pt-stack">
        <article class="pt-card pt-info"><mc-icon name="location_on" aria-hidden="true"></mc-icon><span><strong>Adresse</strong><span>{{ i.address }}</span></span></article>
        <article class="pt-card pt-info"><mc-icon name="schedule" aria-hidden="true"></mc-icon><span><strong>Horaires</strong><span>{{ i.hours }}</span></span></article>
        <article class="pt-card pt-info"><mc-icon name="medical_services" aria-hidden="true"></mc-icon><span><strong>Spécialités</strong><span>{{ i.specialties }}</span></span></article>
        <article class="pt-card pt-info"><mc-icon name="call" aria-hidden="true"></mc-icon><span><strong>Contacts</strong><span>{{ i.contacts }}</span></span></article>
        <a class="pt-btn pt-btn--primary" [href]="'tel:' + phoneLink(i.phone)"><mc-icon name="call" aria-hidden="true"></mc-icon>Appeler la polyclinique</a>
      </div>
    }
  `,
})
export class PortailInfosComponent {
  private readonly portal = inject(PortalService);
  protected readonly info = signal<PortalInfo | null>(null);

  constructor() {
    this.portal.info().subscribe((i) => this.info.set(i));
  }

  protected phoneLink(phone: string): string {
    return phone.replace(/\D/g, '');
  }
}
