import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { PortalInfo } from '../data/portal.model';
import { PortalService } from '../data/portal.service';

/** Informations pratiques : adresse, horaires (ceux de l'agenda), spécialités, contacts, appel direct. */
@Component({
  selector: 'app-portail-infos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (info(); as i) {
      <div class="pt-stack">
        <article class="pt-card pt-info"><span class="material-symbols-outlined" aria-hidden="true">location_on</span><span><strong>Adresse</strong><span>{{ i.address }}</span></span></article>
        <article class="pt-card pt-info"><span class="material-symbols-outlined" aria-hidden="true">schedule</span><span><strong>Horaires</strong><span>{{ i.hours }}</span></span></article>
        <article class="pt-card pt-info"><span class="material-symbols-outlined" aria-hidden="true">medical_services</span><span><strong>Spécialités</strong><span>{{ i.specialties }}</span></span></article>
        <article class="pt-card pt-info"><span class="material-symbols-outlined" aria-hidden="true">call</span><span><strong>Contacts</strong><span>{{ i.contacts }}</span></span></article>
        <a class="pt-btn pt-btn--primary" [href]="'tel:' + phoneLink(i.phone)"><span class="material-symbols-outlined" aria-hidden="true">call</span>Appeler la polyclinique</a>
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
