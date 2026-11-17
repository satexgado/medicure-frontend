import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { BADGE_TONE, NavItem } from '../../../core/navigation/nav.config';
import { badgeText } from '../../../core/navigation/nav.util';
import { NavModel } from '../../../layout/shell/nav-model.service';
import { TabsScrollDirective } from '../tabs-scroll/tabs-scroll.directive';

interface SectionTab {
  item: NavItem;
  count: number;
  tone: string;
}

/**
 * Onglets d'une famille d'écrans voisins (rendez-vous, caisse, pharmacie, soins) : chaque onglet est un VRAI écran du menu
 * (adresse, droits, pastille lus dans `NAV_ITEMS` via `NavModel`), on passe de l'un à l'autre sans repasser par la barre latérale
 * et sans quitter la famille. Les onglets que la personne ne peut pas voir n'existent pas ; un seul onglet restant, la barre disparaît.
 */
@Component({
  selector: 'mc-section-tabs',
  imports: [RouterLink, RouterLinkActive, TabsScrollDirective],
  template: `
    @if (tabs().length > 1) {
      <nav class="tabs st" [attr.aria-label]="label()" data-way="peer">
        @for (t of tabs(); track t.item.path) {
          <a class="tabs__tab" [routerLink]="t.item.path" routerLinkActive="tabs__tab--on" ariaCurrentWhenActive="page"
             [queryParamsHandling]="keepQuery() ? 'preserve' : ''">
            {{ t.item.tabLabel ?? t.item.label }}
            @if (t.count) {
              <span class="st__count" [class]="'st__count st__count--' + t.tone" aria-hidden="true">{{ text(t.count) }}</span>
              <span class="sr-only">{{ t.count }} en attente</span>
            }
          </a>
        }
      </nav>
    }
  `,
  styles: `
    :host { display: block; margin-bottom: var(--space-4); }
    .st { margin-bottom: 0; }
    .tabs__tab { display: inline-flex; align-items: center; gap: var(--space-2); text-decoration: none; }
    .st__count { min-width: 18px; height: 18px; padding: 0 5px; border-radius: var(--radius-full); background: var(--color-sunken); color: var(--color-text-secondary); font-family: var(--font-mono); font-size: var(--text-xs); font-weight: var(--font-weight-semibold); line-height: 18px; text-align: center; }
    .st__count--todo { background: var(--color-warning-tint); color: var(--color-warning-text); }
    .st__count--alert { background: var(--color-danger); color: var(--color-on-danger); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionTabsComponent {
  private readonly model = inject(NavModel);

  /** Adresses (de `NAV_ITEMS`) des onglets, dans l'ordre d'affichage. */
  readonly paths = input.required<readonly string[]>();
  /** Nom de la barre pour les lecteurs d'écran. */
  readonly label = input('Écrans de cette section');
  /** Garder les paramètres d'adresse en changeant d'onglet (ex. le patient choisi). */
  readonly keepQuery = input(false);

  protected readonly tabs = computed<SectionTab[]>(() => {
    const visible = this.model.visible();
    return this.paths()
      .map((path) => visible.find((i) => i.path === path))
      .filter((i): i is NavItem => !!i)
      .map((item) => ({ item, count: this.model.badge(item), tone: item.badge ? BADGE_TONE[item.badge] : 'info' }));
  });

  protected text(count: number): string {
    return badgeText(count);
  }
}
