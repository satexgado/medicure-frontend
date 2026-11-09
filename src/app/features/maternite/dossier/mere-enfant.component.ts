import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Vue mère-enfant : les deux dossiers côte à côte, chacun gardant son identifiant. */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-mere-enfant',
  template: `
    @if (file(); as f) {
      @if (!f.pair) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>La vue mère-enfant est disponible après l'accouchement.</div>
      } @else {
        <div class="mat-pair">
          @for (c of cards(); track c.name) {
            <section class="panel panel--flush" [attr.aria-label]="c.name">
              <div class="mat-pair__head" [class.mat-pair__head--baby]="c.icon === 'child_care'"><mc-icon [name]="c.icon" aria-hidden="true"></mc-icon><span class="mat-pair__id"><strong>{{ c.name }}</strong><small class="adm-muted">{{ c.sub }}</small></span></div>
              @for (r of c.rows; track r.k) { <div class="mat-pair__row"><span class="adm-muted">{{ r.k }}</span><strong>{{ r.v }}</strong></div> }
            </section>
          }
        </div>
        <div class="bl-note" role="note"><mc-icon name="lock" aria-hidden="true"></mc-icon>Lien enregistré : chaque dossier garde son identifiant, et l'enfant est rattaché au dossier de sa mère.</div>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MereEnfantComponent {
  protected readonly state = inject(DossierState);
  protected readonly file = this.state.file;

  protected cards() {
    const p = this.file()?.pair;
    return p ? [p.mother, p.baby] : [];
  }
}
