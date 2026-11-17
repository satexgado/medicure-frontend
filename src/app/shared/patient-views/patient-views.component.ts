import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../ui/icon/icon.component';
import { TabsScrollDirective } from '../ui/tabs-scroll/tabs-scroll.directive';
import { PatientViewKey, patientViews } from './patient-views';

/**
 * Barre des « vues du patient » : le même jeu d'onglets (Historique · Administratif · Médical · Soins) en haut de CHAQUE écran centré sur un patient,
 * pour passer de l'un à l'autre sans repasser par la recherche. Les vues que la personne ne peut pas lire n'existent pas ; une seule vue restante,
 * la barre disparaît. La liste vit dans `patient-views.ts` : un nouvel écran de patient s'y ajoute une fois.
 */
@Component({
  selector: 'mc-patient-views',
  imports: [RouterLink, IconComponent, TabsScrollDirective],
  template: `
    @if (views().length > 1) {
      <nav class="tabs pv" aria-label="Vues du patient" data-way="peer">
        @for (v of views(); track v.key) {
          <a class="tabs__tab" [class.tabs__tab--on]="v.key === current()" [attr.aria-current]="v.key === current() ? 'page' : null" [routerLink]="v.commands">
            <mc-icon [name]="v.icon" aria-hidden="true"></mc-icon>{{ v.label }}
          </a>
        }
      </nav>
    }
  `,
  styles: `
    :host { display: block; }
    .pv { margin-bottom: 0; }
    .tabs__tab { display: inline-flex; align-items: center; gap: var(--space-2); text-decoration: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientViewsComponent {
  private readonly auth = inject(AuthService);

  /** Code du patient (`MED-NNNNNN`). */
  readonly code = input.required<string>();
  /** La vue affichée. */
  readonly current = input.required<PatientViewKey>();

  protected readonly views = computed(() => patientViews(this.code(), (p) => this.auth.hasPermission(p)));
}
