import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { GuideService } from '../../../core/guide/guide.service';
import { IconComponent } from '../icon/icon.component';

/** Bandeau « Étape N · … » du mode découverte : n'existe que si la personne a gardé le mode découverte. */
@Component({
  selector: 'mc-guide-step',
  imports: [IconComponent],
  template: `
    @if (guide.enabled()) {
      <p class="notice" role="note">
        <mc-icon name="info" aria-hidden="true"></mc-icon>
        <span><strong>Étape {{ n() }}</strong> · <ng-content /></span>
      </p>
    }
  `,
  styles: `:host { display: contents; } p { margin: 0; }`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideStepComponent {
  protected readonly guide = inject(GuideService);
  readonly n = input.required<number>();
}
