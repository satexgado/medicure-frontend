import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavModel } from '../../../layout/shell/nav-model.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { SITUATION_REFRESH_MS, SituationFigure, SituationService } from './situation.service';
import { Trend, formatNumber, formatValue, trendOf } from './situation.util';

interface Card {
  figure: SituationFigure;
  value: string;
  number: string;
  trend: Trend | null;
  /** Adresse de l'écran où creuser, seulement si la personne peut l'ouvrir (même règle que le menu). */
  link: string | null;
}

/**
 * « Ma situation » : les chiffres vivants de l'unité de la personne, du plus proche de son métier au moins proche, chacun avec sa
 * comparaison (hier à la même heure) et un clic qui ouvre l'écran où l'on creuse. Le serveur décide de la liste (droits) et des valeurs ;
 * l'écran ne calcule rien d'autre que la tendance affichée. Bloc paresseux de l'accueil, relu chaque minute tant que l'onglet est visible.
 */
@Component({
  selector: 'app-situation',
  imports: [RouterLink, NgTemplateOutlet, IconComponent],
  template: `
    @if (cards().length) {
      <ul class="sit" aria-label="Chiffres de votre unité">
        @for (c of cards(); track c.figure.key) {
          <li class="sit__item">
            @if (c.link) {
              <a class="panel sit__card" [class.sit__card--warning]="c.figure.tone === 'warning'" [class.sit__card--danger]="c.figure.tone === 'danger'" [routerLink]="c.link" [attr.aria-label]="ariaLabel(c)">
                <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletContext]="{ $implicit: c }"></ng-container>
              </a>
            } @else {
              <div class="panel sit__card" [class.sit__card--warning]="c.figure.tone === 'warning'" [class.sit__card--danger]="c.figure.tone === 'danger'">
                <ng-container [ngTemplateOutlet]="body" [ngTemplateOutletContext]="{ $implicit: c }"></ng-container>
              </div>
            }
          </li>
        }
      </ul>
      @if (service.generatedAt(); as at) {
        <p class="sit__foot">Mis à jour à {{ time(at) }}. Comparaison avec la veille à la même heure.@if (service.failed()) { <strong> Actualisation impossible pour le moment : derniers chiffres connus.</strong> }</p>
      }
    } @else if (service.failed()) {
      <p class="notice notice--plain" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon><span>Les chiffres de votre unité ne sont pas disponibles pour le moment. <button type="button" class="sit__link" (click)="service.refresh()">Réessayer</button></span></p>
    } @else if (!service.settled()) {
      <p class="sit__loading" role="status">Chargement des chiffres…</p>
    }

    <ng-template #body let-c>
      <span class="sit__label">{{ c.figure.label }}</span>
      <span class="sit__value" aria-hidden="true"><span class="mono">{{ c.number }}</span>@if (c.figure.unit) { <small>{{ c.figure.unit }}</small> }</span><span class="sr-only">{{ c.value }}</span>
      @if (c.trend; as t) {
        <span class="sit__trend" [class.sit__trend--good]="t.mood === 'good'" [class.sit__trend--bad]="t.mood === 'bad'">
          @switch (t.dir) { @case ('up') { <mc-icon name="arrow_upward" aria-hidden="true"></mc-icon> } @case ('down') { <mc-icon name="arrow_downward" aria-hidden="true"></mc-icon> } @default { <mc-icon name="remove" aria-hidden="true"></mc-icon> } }
          <strong class="mono">{{ t.text }}</strong>
          <small>{{ t.reference }}</small>
        </span>
      }
      @if (c.figure.hint) { <small class="sit__hint">{{ c.figure.hint }}</small> }
    </ng-template>
  `,
  styles: `
    :host { display: block; }
    .sit { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 210px), 1fr)); gap: var(--space-3); }
    .sit__card { display: flex; flex-direction: column; gap: var(--space-1); height: 100%; padding: var(--space-4); border-left: 4px solid var(--color-border); color: inherit; text-decoration: none; }
    a.sit__card:hover { background: var(--color-accent-tint); border-color: var(--color-accent-border); }
    a.sit__card:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .sit__card--warning { border-left-color: var(--color-warning); }
    .sit__card--danger { border-left-color: var(--color-danger); }
    .sit__label { color: var(--color-text-secondary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .sit__value { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-1); font-size: var(--text-2xl); font-weight: var(--font-weight-bold); line-height: 1.15; }
    .sit__value > span { white-space: nowrap; }
    .sit__value small { white-space: nowrap; color: var(--color-text-secondary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .sit__trend { display: flex; align-items: center; gap: var(--space-1); flex-wrap: wrap; color: var(--color-text-secondary); font-size: var(--text-sm); }
    .sit__trend small { flex-basis: 100%; color: var(--color-text-tertiary); font-size: var(--text-xs); }
    .sit__trend--good { color: var(--color-success-text); }
    .sit__trend--bad { color: var(--color-danger-text); }
    .sit__hint { color: var(--color-text-secondary); font-size: var(--text-sm); }
    .sit__foot, .sit__loading { margin: var(--space-2) 0 0; color: var(--color-text-tertiary); font-size: var(--text-xs); }
    .sit__loading { margin: 0; }
    /* Téléphone : deux cartes par ligne (six chiffres ne doivent pas faire un écran entier de cartes empilées). */
    @media (max-width: 767px) { .sit { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2); } .sit__card { padding: var(--space-3); } }
    .sit__link { padding: 0; border: 0; background: none; color: var(--color-accent-text); font: inherit; cursor: pointer; text-decoration: underline; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SituationComponent {
  protected readonly service = inject(SituationService);
  private readonly nav = inject(NavModel);

  protected readonly cards = computed<Card[]>(() => {
    const open = new Set(this.nav.visible().map((i) => i.path));
    return this.service.figures().map((figure) => ({
      figure,
      value: formatValue(figure.value, figure.unit),
      number: formatNumber(figure.value),
      trend: trendOf(figure),
      link: figure.path && open.has(figure.path) ? figure.path : null,
    }));
  });

  constructor() {
    this.service.refresh();
    // Chiffres frais : chaque minute tant que l'onglet est visible, et dès qu'on y revient.
    const tick = window.setInterval(() => { if (document.visibilityState === 'visible') this.service.refresh(); }, SITUATION_REFRESH_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') this.service.refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    inject(DestroyRef).onDestroy(() => { window.clearInterval(tick); document.removeEventListener('visibilitychange', onVisible); });
  }

  protected time(iso: string): string {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  /** Phrase lue par les lecteurs d'écran : libellé, valeur, tendance, indication. */
  protected ariaLabel(c: Card): string {
    const t = c.trend ? `, ${c.trend.dir === 'up' ? 'en hausse' : c.trend.dir === 'down' ? 'en baisse' : 'stable'} (${c.trend.reference})` : '';
    return `${c.figure.label} : ${c.value}${t}${c.figure.hint ? `. ${c.figure.hint}` : ''}`;
  }
}
