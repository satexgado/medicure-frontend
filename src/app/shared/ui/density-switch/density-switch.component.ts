import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { DENSITY_CHOICES, Density, DensityService } from '../../../core/density/density.service';

/**
 * Sélecteur du confort d'affichage (Dense · Normal · Grand), réutilisé par le menu du compte et par « Mon compte ».
 * `scope="account"` règle le compte (il suit la personne) ; `scope="device"` règle CET appareil seulement ; avec `inherit`, une
 * quatrième case « Comme mon compte » rend l'appareil au compte. Le changement s'applique tout de suite à toute l'interface.
 */
@Component({
  selector: 'mc-density-switch',
  host: { '[class.dsw--menu]': 'menu()' },
  template: `
    @if (menu()) { <small class="dsw__caption">Affichage sur cet appareil</small> }
    <div class="segmented" role="group" [attr.aria-label]="label()">
      @if (scope() === 'device' && inherit()) {
        <button type="button" [class.segmented--on]="current() === 'inherit'" [attr.aria-pressed]="current() === 'inherit'" (click)="density.setDevice(null)" title="Suivre le réglage de mon compte">Comme mon compte</button>
      }
      @for (c of choices; track c.value) {
        <button type="button" [class.segmented--on]="current() === c.value" [attr.aria-pressed]="current() === c.value" [title]="c.hint" (click)="pick(c.value)">{{ c.label }}</button>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    :host(.dsw--menu) { padding: var(--space-2) var(--space-3); border-top: 1px solid var(--color-border); }
    .dsw__caption { display: block; margin-bottom: var(--space-1-5); color: var(--color-text-tertiary); font-size: var(--text-xs); }
    .segmented { display: flex; flex-wrap: wrap; }
    .segmented button { flex: 1 1 auto; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DensitySwitchComponent {
  protected readonly density = inject(DensityService);
  readonly scope = input<'account' | 'device'>('device');
  readonly inherit = input(false);
  readonly label = input('Confort d’affichage');
  /** Version du menu du compte : légende et filet au-dessus. */
  readonly menu = input(false);
  protected readonly choices = DENSITY_CHOICES;

  /** Case allumée : le choix du compte (ou de l'appareil) ; sans « Comme mon compte », la case du réglage réellement affiché. */
  protected readonly current = computed<Density | 'inherit'>(() => {
    if (this.scope() === 'account') return this.density.account() ?? 'standard';
    return this.density.device() ?? (this.inherit() ? 'inherit' : this.density.effective());
  });

  protected pick(value: Density): void {
    if (this.scope() === 'account') this.density.setAccount(value);
    else this.density.setDevice(value);
  }
}
