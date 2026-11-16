import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalAppointment, STATUS_TONE } from '../data/portal.model';
import { portalDayShort } from '../data/portal-date.util';
import { PortalService } from '../data/portal.service';
import { VisiteDuJourComponent } from '../visite/visite-du-jour.component';

/** Mes rendez-vous : à venir / passés, modification et annulation (jusqu'à 2 h avant ; au-delà, appeler le secrétariat). */
@Component({
  selector: 'app-portail-rdv-liste',
  imports: [VisiteDuJourComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      <!-- L'accompagnant n'a pas d'accueil : le guide de la visite du jour (stations de ses droits) s'affiche ici. -->
      @if (portal.user()?.companion) { <app-visite-du-jour /> }
      <div class="pt-seg" role="tablist" aria-label="Rendez-vous">
        <button type="button" role="tab" [class.pt-seg--on]="tab() === 'up'" [attr.aria-selected]="tab() === 'up'" (click)="setTab('up')">À venir</button>
        <button type="button" role="tab" [class.pt-seg--on]="tab() === 'past'" [attr.aria-selected]="tab() === 'past'" (click)="setTab('past')">Passés</button>
      </div>

      @for (r of rows(); track r.id) {
        <article class="pt-card">
          <div class="pt-card__head"><strong>{{ day(r.date) }} · {{ r.time }}</strong><span [class]="'pt-badge pt-badge--' + tone[r.status]">{{ r.status }}</span></div>
          <span>{{ r.doctor }} · {{ r.specialty }}</span>
          @if (r.can_change) {
            <div class="pt-card__actions">
              <button type="button" class="pt-btn pt-btn--outline" (click)="modify(r)">Modifier</button>
              <button type="button" class="pt-btn pt-btn--danger" (click)="asking.set(r)">Annuler</button>
            </div>
          }
          @if (r.locked) { <small class="pt-muted">Moins de 2 h avant : appelez le secrétariat au 21 27 00 00.</small> }
        </article>
      } @empty {
        @if (rows() !== null) { <p class="pt-empty">Aucun rendez-vous.</p> }
      }
    </div>

    @if (asking(); as r) {
      <div class="pt-sheet-backdrop" (click)="asking.set(null)">
        <div class="pt-sheet" role="alertdialog" aria-modal="true" aria-label="Annuler ce rendez-vous" (click)="$event.stopPropagation()">
          <h2>Annuler ce rendez-vous ?</h2>
          <p>{{ day(r.date) }} à {{ r.time }} avec {{ r.doctor }}</p>
          <button type="button" class="pt-btn pt-btn--danger-fill" [disabled]="busy()" (click)="cancel(r)">Oui, annuler</button>
          <button type="button" class="pt-btn pt-btn--grey" (click)="asking.set(null)">Non, garder</button>
        </div>
      </div>
    }
  `,
})
export class PortailRdvListeComponent {
  protected readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly tone = STATUS_TONE;
  protected readonly day = portalDayShort;
  protected readonly tab = signal<'up' | 'past'>('up');
  protected readonly rows = signal<PortalAppointment[] | null>(null);
  protected readonly asking = signal<PortalAppointment | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    this.load();
  }

  protected setTab(t: 'up' | 'past'): void {
    this.tab.set(t);
    this.load();
  }

  private load(): void {
    this.portal.appointments(this.tab()).subscribe({ next: (r) => this.rows.set(r), error: () => this.rows.set([]) });
  }

  /** Déplacer un rendez-vous : même médecin, on repart du choix du jour. */
  protected modify(r: PortalAppointment): void {
    void this.router.navigate(['/portail/rdv/nouveau'], { queryParams: { modifier: r.id, medecin: r.practitioner_id } });
  }

  protected cancel(r: PortalAppointment): void {
    this.busy.set(true);
    this.portal.cancel(r.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.asking.set(null);
        this.toast.success('Rendez-vous annulé.');
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.asking.set(null);
        this.toast.error(errorText(e));
        this.load();
      },
    });
  }
}
