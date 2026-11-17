import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, UrlTree } from '@angular/router';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { WayfindingService } from './wayfinding.service';

/**
 * Barre de repérage, sous l'en-tête : « Retour à <endroit d'où l'on vient> » (avec l'onglet, la recherche ou le tiroir tels qu'on les a laissés)
 * et le fil d'Ariane de la page (domaine › écran › détail). Elle n'existe que là où elle sert : une page de détail, ou un écran atteint depuis
 * un autre par un lien ; jamais sur un écran de liste ouvert depuis le menu (son titre dit déjà où l'on est).
 */
@Component({
  selector: 'app-wayfinding-bar',
  imports: [RouterLink, IconComponent],
  template: `
    @if (way.bar(); as b) {
      <div class="wf">
        @if (b.back; as back) {
          <a class="wf__back" [routerLink]="tree(back.url)" (click)="way.mark('resume')" [attr.title]="'Retour à ' + back.label">
            <mc-icon name="arrow_back" aria-hidden="true"></mc-icon>
            <span class="wf__back-text">Retour à {{ back.label }}</span>
          </a>
        }
        <nav class="wf__trail" aria-label="Où vous êtes">
          <ol>
            @for (c of b.crumbs; track $index) {
              <li [class.wf__here]="c.current" [attr.aria-current]="c.current ? 'page' : null">
                @if (c.url) { <a [routerLink]="tree(c.url)" (click)="way.mark('resume')">{{ c.label }}</a> } @else { <span>{{ c.label }}</span> }
              </li>
            }
          </ol>
        </nav>
      </div>
    }
  `,
  styles: `
    :host { display: block; }
    .wf { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2) var(--space-4); padding: var(--space-3) var(--space-6) 0; font-size: var(--text-sm); }
    .wf__back { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--control-h); max-width: 100%; padding: 0 var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-accent-text); font-weight: var(--font-weight-semibold); text-decoration: none; }
    .wf__back:hover { background: var(--color-accent-tint); border-color: var(--color-accent); }
    .wf__back:focus-visible, .wf__trail a:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .wf__back-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .wf__trail { min-width: 0; }
    ol { display: flex; flex-wrap: wrap; align-items: center; margin: 0; padding: 0; list-style: none; color: var(--color-text-tertiary); }
    li + li::before { content: '›' / ''; margin: 0 var(--space-2); color: var(--color-text-tertiary); }
    .wf__trail a { color: var(--color-text-secondary); text-decoration: none; border-radius: var(--radius-sm); }
    .wf__trail a:hover { color: var(--color-accent-text); text-decoration: underline; }
    .wf__here { color: var(--color-text-primary); font-weight: var(--font-weight-semibold); }
    @media (max-width: 719.98px) {
      .wf { flex-wrap: nowrap; gap: var(--space-3); padding: var(--space-3) var(--space-4) 0; }
      .wf__back { flex: 0 1 auto; min-width: 0; }
      .wf__trail { flex: 1 1 0; }
      ol { flex-wrap: nowrap; }
      .wf__here { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .wf__trail li:not(.wf__here) { display: none; }
      .wf__trail li + li::before { content: none; }
    }
    @media print { :host { display: none; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WayfindingBarComponent {
  protected readonly way = inject(WayfindingService);
  private readonly router = inject(Router);

  /** Une adresse avec ses paramètres (`?onglet=…`) en lien : le routeur ne l'accepte entière que sous forme d'arbre d'adresse. */
  protected tree(url: string): UrlTree {
    return this.router.parseUrl(url);
  }
}
