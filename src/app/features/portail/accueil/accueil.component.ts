import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PortalHome } from '../data/portal.model';
import { PortalSummary } from '../data/portal-v2.model';
import { STATUS_TONE } from '../data/portal.model';
import { portalDayLong } from '../data/portal-date.util';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { VisiteDuJourComponent } from '../visite/visite-du-jour.component';

/** Jour local au format du serveur (AAAA-MM-JJ). */
function localDay(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Accueil : visite du jour (le jour d'une visite), prochain rendez-vous, prise de rendez-vous, demande de visite à domicile. */
@Component({
  selector: 'app-portail-accueil',
  imports: [IconComponent, RouterLink, VisiteDuJourComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (home(); as h) {
      <div class="pt-stack">
        <p class="pt-hello">Bonjour {{ h.first_name }}</p>
        <app-visite-du-jour (shown)="visiting.set($event)" />
        @if (upcoming(h); as n) {
          <a class="pt-next" routerLink="/portail/rdv">
            <span class="pt-next__label">VOTRE PROCHAIN RENDEZ-VOUS</span>
            <span class="pt-next__day">{{ dayLong(n.date) }}</span>
            <span class="pt-next__time">{{ n.time }}</span>
            <span class="pt-next__doc">{{ n.doctor }} · {{ n.specialty }}</span>
            <span class="pt-badge" [class]="'pt-badge pt-badge--' + tone[n.status]">{{ n.status }}</span>
          </a>
        }
        <a class="pt-big pt-big--primary" routerLink="/portail/rdv/nouveau"><mc-icon name="calendar_add_on" aria-hidden="true"></mc-icon>Prendre rendez-vous</a>
        <a class="pt-big pt-big--outline" routerLink="/portail/domicile"><mc-icon name="home_health" aria-hidden="true"></mc-icon>Demander une visite à domicile</a>
        @if (summary(); as s) {
          <div class="pt-tiles" aria-label="Mon espace">
            <a class="pt-tile" routerLink="/portail/resultats"><mc-icon name="lab_profile" aria-hidden="true"></mc-icon><strong>Mes résultats</strong><small [class.pt-warn]="!s.results_active">{{ s.results_active ? (s.new_results ? s.new_results + ' nouveau' + (s.new_results > 1 ? 'x' : '') : 'À jour') : 'À activer' }}</small></a>
            <a class="pt-tile" routerLink="/portail/documents"><mc-icon name="description" aria-hidden="true"></mc-icon><strong>Mes documents</strong><small>{{ s.results_active ? s.documents + ' document' + (s.documents > 1 ? 's' : '') : 'À activer' }}</small></a>
            <a class="pt-tile" routerLink="/portail/factures"><mc-icon name="receipt_long" aria-hidden="true"></mc-icon><strong>Mes factures</strong><small [class.pt-bad]="s.unpaid_bills > 0">{{ s.unpaid_bills ? s.unpaid_bills + ' à payer' : 'À jour' }}</small></a>
            <a class="pt-tile" routerLink="/portail/proches"><mc-icon name="group" aria-hidden="true"></mc-icon><strong>Mes proches</strong><small>{{ s.relatives }} personne{{ s.relatives > 1 ? 's' : '' }}</small></a>
            <a class="pt-tile" routerLink="/portail/profil"><mc-icon name="person" aria-hidden="true"></mc-icon><strong>Mon profil</strong><small>Mes informations</small></a>
            <a class="pt-tile" routerLink="/portail/infos"><mc-icon name="info" aria-hidden="true"></mc-icon><strong>Infos pratiques</strong><small>Horaires, contacts</small></a>
          </div>
        }
      </div>
    } @else if (failed()) {
      <div class="pt-empty" role="alert">Impossible de charger votre accueil. Vérifiez votre connexion.</div>
    }
  `,
})
export class PortailAccueilComponent {
  private readonly portal = inject(PortalService);

  protected readonly tone = STATUS_TONE;
  protected readonly dayLong = portalDayLong;
  protected readonly home = signal<PortalHome | null>(null);
  protected readonly failed = signal(false);
  /** Vrai le jour d'une visite : le guide « Votre visite aujourd’hui » remplace alors la carte du rendez-vous du jour. */
  protected readonly visiting = signal(false);
  protected readonly summary = signal<PortalSummary | null>(null);

  /** Prochain rendez-vous à afficher en carte : celui d'aujourd'hui est déjà dans le guide de la visite. */
  protected upcoming(h: PortalHome): PortalHome['next'] {
    return h.next && this.visiting() && h.next.date === localDay() ? null : h.next;
  }

  constructor() {
    this.portal.summary().subscribe({ next: (s) => this.summary.set(s), error: () => undefined });
    this.portal.home().subscribe({
      next: (h) => {
        this.home.set(h);
        this.portal.unread.set(h.unread_notifications);
      },
      error: () => this.failed.set(true),
    });
  }
}
