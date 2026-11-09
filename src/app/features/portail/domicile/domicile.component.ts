import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Demande de visite à domicile : motif (sans détail médical), adresse ou position ; la coordination rappelle pour le prix et l'heure. */
@Component({
  selector: 'app-portail-domicile',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      @if (!sent()) {
        <p><strong>Pourquoi ?</strong> <span class="pt-muted">(pas besoin de détail)</span></p>
        <div class="pt-grid2" role="group" aria-label="Motif">
          @for (m of motifs(); track m) {
            <button type="button" class="pt-choice" [class.pt-choice--on]="motif() === m" [attr.aria-pressed]="motif() === m" (click)="motif.set(m)">{{ m }}</button>
          }
        </div>
        <label class="pt-field"><span>Adresse ou quartier</span>
          <input class="pt-input" placeholder="Ex. Malibougou, Kati" [value]="address()" (input)="typing($any($event.target).value)" /></label>
        @if (estimate(); as e) {
          <p class="pt-muted" role="status">
            @if (e.manual) { Adresse hors de notre zone habituelle : le coordinateur confirmera le prix et l'heure. }
            @else { <strong>{{ e.zone }}</strong> · forfait de déplacement {{ fee(e.fee) }} · délai {{ e.delay }}. }
          </p>
        }
        <label class="pt-field"><span>Repère</span>
          <input class="pt-input" placeholder="Ex. près de la mosquée verte" [value]="landmark()" (input)="landmark.set($any($event.target).value)" /></label>
        <button type="button" class="pt-btn pt-btn--outline" [class.pt-btn--on]="gps()" [attr.aria-pressed]="gps()" (click)="gps.set(!gps())">
          <mc-icon [name]="gps() ? 'my_location' : 'location_on'" aria-hidden="true"></mc-icon>{{ gps() ? 'Position partagée' : 'Partager ma position' }}
        </button>
        <button type="button" class="pt-btn pt-btn--primary" [disabled]="!ready() || busy()" (click)="send()">Envoyer la demande</button>
      } @else {
        <div class="pt-done"><span class="pt-done__icon"><mc-icon name="check" aria-hidden="true"></mc-icon></span>
          <h2 class="pt-title">Demande enregistrée</h2><p>{{ message() }}</p></div>
        <a class="pt-btn pt-btn--primary" routerLink="/portail">Retour à l'accueil</a>
      }
    </div>
  `,
})
export class PortailDomicileComponent {
  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);

  protected readonly motifs = signal<string[]>([]);   // motifs servis par le serveur
  protected readonly motif = signal<string | null>(null);
  protected readonly address = signal('');
  protected readonly landmark = signal('');
  protected readonly gps = signal(false);
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly message = signal('');
  protected readonly ready = computed(() => !!this.motif() && (this.address().trim().length > 0 || this.gps()));

  protected readonly estimate = signal<{ zone: string | null; fee: number | null; delay: string | null; manual: boolean } | null>(null);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.portal.options().subscribe((o) => this.motifs.set(o.visit_motifs));
  }

  protected fee(n: number | null): string {
    return fcfa(n ?? 0);
  }

  /** Après une courte pause de saisie, annonce la zone et le forfait que la coordination appliquera. */
  protected typing(value: string): void {
    this.address.set(value);
    clearTimeout(this.timer);
    if (value.trim().length < 3) return this.estimate.set(null);
    this.timer = setTimeout(() => this.portal.homeVisitEstimate(value.trim()).subscribe({ next: (e) => this.estimate.set(e), error: () => this.estimate.set(null) }), 400);
  }

  protected send(): void {
    const motif = this.motif();
    if (!motif || !this.ready() || this.busy()) return;
    this.busy.set(true);
    this.portal.homeVisit({ motif, address: this.address(), landmark: this.landmark(), gps: this.gps() }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.message.set(r.message);
        this.sent.set(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
