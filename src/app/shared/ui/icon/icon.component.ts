import { ChangeDetectionStrategy, Component, computed, input, isDevMode } from '@angular/core';
import { ICON_MAP } from './icon-map';

const warned = new Set<string>();

/**
 * Icône Font Awesome (auto-hébergée) désignée par un nom sémantique de {@link ICON_MAP}.
 * <mc-icon name="add" /> ou <mc-icon [name]="item.icon" />. La boîte de l'hôte fait 1 em × 1 em (comme l'ancienne
 * police Material) : la taille se règle par `font-size` sur l'hôte ; le glyphe en occupe `--mc-icon-scale` (0,72).
 * Décorative par défaut (aria-hidden) : ajouter `aria-label`/`title` sur l'hôte pour une icône qui porte un sens.
 */
@Component({
  selector: 'mc-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.aria-hidden]': 'null' },
  template: '<i [class]="cls()" aria-hidden="true"></i>',
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex: none;
      width: 1em;
      height: 1em;
      font-size: var(--text-2xl);
      line-height: 1;
      vertical-align: middle;
    }
    i {
      font-size: calc(1em * var(--mc-icon-scale, 0.72));
      line-height: 1;
    }
  `,
})
export class IconComponent {
  readonly name = input.required<string>();

  protected readonly cls = computed(() => {
    const name = this.name();
    const fa = ICON_MAP[name];
    if (!fa) {
      if (isDevMode() && !warned.has(name)) {
        warned.add(name);
        console.warn(`[mc-icon] icône « ${name} » absente de ICON_MAP`);
      }
      return 'fas fa-question';
    }
    return fa.startsWith('r:') ? `far fa-${fa.slice(2)}` : `fas fa-${fa}`;
  });
}
