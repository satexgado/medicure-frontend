import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PortalVisit, VisitStep } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';

/** Rafraîchissement du guide pendant la visite (même cadence que le tableau « Parcours » du personnel). */
export const VISIT_REFRESH_MS = 30_000;

/** « 0 » → c'est bientôt son tour ; sinon le nombre de personnes avant lui (jamais une durée promise). */
export function aheadText(n: number): string {
  if (n <= 0) return 'Personne avant vous : c’est bientôt votre tour.';
  return n === 1 ? '1 personne avant vous' : `${n} personnes avant vous`;
}

/**
 * « Votre visite aujourd’hui » : le jour d'une visite, le patient lit où il en est, où aller et combien de personnes sont avant lui.
 * Tout est décidé par le serveur (`GET /portal/visit`, dérivé du parcours du personnel) : le composant n'affiche rien les autres jours,
 * se rafraîchit tant que la visite est en cours et que l'écran est visible, et s'arrête une fois la visite terminée.
 */
@Component({
  selector: 'app-visite-du-jour',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visit(); as v) {
      @if (v.today) {
        <section class="pt-visit" aria-labelledby="pt-visit-h">
          <div class="pt-visit__head">
            <h2 id="pt-visit-h">Votre visite aujourd’hui</h2>
            <small>@if (v.ticket) { <strong class="pt-visit__ticket">N° {{ v.ticket }}</strong> · }à jour à {{ v.generated_at }}</small>
          </div>

          @if (v.appointment; as a) {
            <p class="pt-visit__appt">
              <strong class="mono">{{ a.time }}</strong>
              <span>{{ a.doctor }} · {{ a.specialty }}</span>
              <span class="pt-visit__where"><mc-icon name="location_on" aria-hidden="true"></mc-icon>À votre arrivée, présentez-vous à l’accueil.</span>
            </p>
          }

          @if (v.steps.length) {
            <ol class="pt-visit__steps">
              @for (s of v.steps; track s.key) {
                <li class="pt-visit__step" [class.pt-visit__step--active]="s.state === 'active'" [attr.aria-current]="s.state === 'active' ? 'step' : null">
                  <span class="pt-visit__dot" aria-hidden="true">@if (s.state === 'done') { <mc-icon name="check"></mc-icon> }</span>
                  <div class="pt-visit__body">
                    <span class="pt-visit__line">
                      <strong>{{ s.label }}</strong>
                      <span class="mono">{{ s.state === 'done' ? s.since : 'depuis ' + s.since }}</span>
                    </span>
                    @if (s.state === 'done') { <span class="sr-only">Étape terminée</span> }
                    @if (s.called) { <strong class="pt-visit__turn"><mc-icon name="campaign" aria-hidden="true"></mc-icon>C’est votre tour : votre numéro est appelé.</strong> }
                    @if (s.text && !s.called) { <span>{{ s.text }}</span> }
                    @if (s.where && !s.called) { <span class="pt-visit__where"><mc-icon name="location_on" aria-hidden="true"></mc-icon>{{ s.where }}</span> }
                    @if (s.ahead !== null && !s.called) { <span class="pt-visit__ahead">{{ ahead(s.ahead) }}</span> }
                    @if (s.bill) { <a class="pt-btn pt-btn--primary" [routerLink]="['/portail/factures', s.bill]">Payer depuis mon téléphone</a> }
                  </div>
                </li>
              }
            </ol>
          }

          @if (v.over) {
            <p class="pt-visit__over"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Votre visite est terminée. Bon rétablissement.</p>
          }
          <p class="sr-only" role="status">{{ announce() }}</p>
        </section>
      }
    }
  `,
})
export class VisiteDuJourComponent {
  private readonly portal = inject(PortalService);

  /** Vrai dès qu'il y a une visite aujourd'hui : l'accueil masque alors sa carte « prochain rendez-vous » du jour. */
  readonly shown = output<boolean>();
  protected readonly visit = signal<PortalVisit | null>(null);
  protected readonly ahead = aheadText;
  /** Phrase lue par les lecteurs d'écran : ne change (donc n'est relue) que si l'étape en cours ou le rang change. */
  protected readonly announce = computed(() => {
    const v = this.visit();
    if (!v?.today) return '';
    if (v.over) return 'Votre visite est terminée.';
    return v.steps.filter((s) => s.state === 'active').map((s: VisitStep) => `${s.label}${s.called ? ' : c’est votre tour' : s.ahead !== null ? ' : ' + aheadText(s.ahead) : ''}`).join('. ');
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    this.load();
    const onVisible = (): void => {
      if (document.visibilityState === 'visible' && this.timer) this.load();
    };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => {
      this.stop();
      document.removeEventListener('visibilitychange', onVisible);
    });
  }

  private load(): void {
    this.portal.visit().subscribe({
      next: (v) => {
        this.visit.set(v);
        this.shown.emit(v.today);
        // On ne surveille que le jour d'une visite en cours : rien à rafraîchir les autres jours, ni une fois la visite terminée.
        if (v.today && !v.over) this.start();
        else this.stop();
      },
      // Panne passagère : on garde le dernier état affiché, le prochain tour réessaie.
      error: () => undefined,
    });
  }

  private start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (document.visibilityState === 'visible') this.load();
    }, VISIT_REFRESH_MS);
  }

  private stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}
