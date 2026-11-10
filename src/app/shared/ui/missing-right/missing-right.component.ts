import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/**
 * Bloc « droit manquant » : un bloc fermé garde sa place, avec un cadenas, le nom du droit et la marche à suivre.
 * À afficher À LA PLACE d'un message d'erreur réseau quand le serveur répond 403.
 */
@Component({
  selector: 'mc-missing-right',
  imports: [IconComponent],
  template: `
    <div class="mr" role="note">
      <mc-icon name="lock" aria-hidden="true"></mc-icon>
      <span>
        <strong>{{ title() }}</strong>
        <small>Il faut le droit « {{ right() }} ». Adressez-vous à l’administrateur.</small>
      </span>
    </div>
  `,
  styles: `
    .mr { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-4); border: 1px dashed var(--color-border-strong); border-radius: var(--radius-md); background: var(--color-surface-2); color: var(--color-text-secondary); }
    .mr mc-icon { font-size: var(--text-xl); color: var(--color-text-tertiary); }
    .mr span { display: flex; flex-direction: column; gap: 2px; }
    .mr strong { color: var(--color-text-primary); }
    .mr small { font-size: var(--text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MissingRightComponent {
  /** Ce qui n'est pas accessible (« Encaisser les factures »). */
  readonly title = input.required<string>();
  /** Nom lisible du droit (« Caisse · créer »). */
  readonly right = input.required<string>();
}
