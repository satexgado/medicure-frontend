import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalResult } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Détail d'un résultat : chaque valeur sur une jauge (zone habituelle au milieu), lecture simple, téléchargement du PDF. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-resultat',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (result(); as r) {
      <div class="pt-stack">
        <div class="pt-cell"><h2 class="pt-title">{{ r.title }}</h2><span class="pt-muted">{{ r.date }} · validé par {{ r.validated_by }} · prescrit par {{ r.prescriber }}</span></div>
        @for (x of r.rows; track x.label) {
          <div class="pt-gauge-card">
            <div class="pt-gauge-card__head"><strong>{{ x.label }}</strong><span [class]="'pt-val pt-val--' + x.status">{{ x.value }} <small>{{ x.unit }}</small></span></div>
            @if (x.position !== null) {
              <div class="pt-gauge" role="img" [attr.aria-label]="x.label + ' : ' + x.note"><span class="pt-gauge__zone"></span><span [class]="'pt-gauge__dot pt-gauge__dot--' + x.status" [style.left.%]="x.position"></span></div>
            }
            <div class="pt-gauge-card__foot"><span>Valeurs habituelles : {{ x.reference }}</span><strong [class]="'pt-val pt-val--' + x.status">{{ x.note }}</strong></div>
          </div>
        }
        <div class="pt-info"><mc-icon name="forum" aria-hidden="true"></mc-icon>Votre médecin vous expliquera ces résultats lors de votre prochain rendez-vous.</div>
        <button type="button" class="pt-btn pt-btn--outline" [disabled]="busy()" (click)="download(r)"><mc-icon name="download" aria-hidden="true"></mc-icon>Télécharger le PDF</button>
      </div>
    }
  `,
})
export class PortailResultatComponent {
  readonly id = input.required<string>();

  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly result = signal<PortalResult | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    effect(() => {
      this.portal.result(this.id()).subscribe({ next: (r) => this.result.set(r), error: () => void this.router.navigate(['/portail/resultats']) });
    });
  }

  protected download(r: PortalResult): void {
    this.busy.set(true);
    this.portal.resultPdf(r.id).subscribe({
      next: (b) => {
        this.busy.set(false);
        this.portal.save(b, `resultats-${r.id}.pdf`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
