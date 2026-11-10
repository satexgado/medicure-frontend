import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Petit « ? » d'aide à côté d'un terme technique (Part couverte, Remise, Cible, H/B/C…). Visible en toutes circonstances (hors mode
 * découverte aussi) ; le texte est en infobulle (`title`) ET lu par les lecteurs d'écran (nom accessible).
 */
@Component({
  selector: 'mc-help-tip',
  template: `<span class="ht" role="img" tabindex="0" [attr.title]="text()" [attr.aria-label]="'Aide : ' + text()">?</span>`,
  styles: `
    .ht { display: inline-grid; place-items: center; width: 16px; height: 16px; margin-left: 4px; border-radius: 50%; background: var(--color-sunken); color: var(--color-text-secondary); font-size: 10px; font-weight: 700; cursor: help; vertical-align: middle; }
    .ht:hover, .ht:focus-visible { background: var(--color-accent-tint); color: var(--color-accent-text); outline: none; }
    .ht:focus-visible { box-shadow: var(--shadow-focus-thin); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpTipComponent {
  /** Explication courte, sans jargon. */
  readonly text = input.required<string>();
}
