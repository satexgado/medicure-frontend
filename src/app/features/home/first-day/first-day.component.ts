import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuideService } from '../../../core/guide/guide.service';
import { FirstDayTask, OnboardingService } from '../../../core/onboarding/onboarding.service';
import { NavModel } from '../../../layout/shell/nav-model.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** « 12 nov. » : le jour où le geste a été fait pour la première fois. */
export function doneDay(iso: string | null): string {
  if (!iso) return 'Fait';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Fait' : `Fait le ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}`;
}

/**
 * « Votre première journée » : la carte du mode découverte de l'accueil. Les gestes viennent du serveur d'après les DROITS de la personne
 * et sont cochés d'après ce qu'elle a réellement fait (journal d'audit de son compte) : on ne coche rien à la main. Le premier geste non
 * fait est mis en avant avec un bouton ; un geste n'est un lien que si la personne peut ouvrir l'écran (même règle que le menu).
 * Sans réponse du serveur (ou sans geste), la carte retombe sur les trois repères de l'aide en ligne.
 * Morceau PARESSEUX (`@defer` dans l'accueil) : n'alourdit pas le premier chargement.
 */
@Component({
  selector: 'app-first-day',
  imports: [RouterLink, IconComponent],
  template: `
    @if (onboarding.settled() && (tasks().length || steps().length)) {
      <section class="panel fd" aria-labelledby="fd-title">
        <div class="fd__head">
          <strong id="fd-title"><mc-icon name="flag" aria-hidden="true"></mc-icon>{{ tasks().length ? 'Votre première journée' : 'Premiers pas' }}</strong>
          @if (tasks().length) { <span class="fd__count mono">{{ onboarding.done() }} sur {{ onboarding.total() }}</span> }
          <button type="button" class="btn btn--ghost btn--sm fd__hide" (click)="guide.set(false)">Masquer</button>
        </div>

        @if (tasks().length) {
          <div class="fd__bar" role="progressbar" aria-label="Progression de votre première journée" aria-valuemin="0" [attr.aria-valuemax]="onboarding.total()" [attr.aria-valuenow]="onboarding.done()"><span [style.width.%]="percent()"></span></div>
          @if (onboarding.complete()) {
            <p class="notice notice--success" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Vous avez fait le tour de votre poste. Vous pouvez masquer cette carte : elle reste à un clic dans « Mon espace ».</p>
          }
          <ol class="fd__list">
            @for (t of tasks(); track t.key; let i = $index) {
              <li class="fd__task" [class.fd__task--done]="t.done" [class.fd__task--next]="isNext(t)">
                <span class="fd__mark" aria-hidden="true">@if (t.done) { <mc-icon name="check"></mc-icon> } @else { {{ i + 1 }} }</span>
                <span class="fd__text">
                  <strong>{{ t.title }}<span class="sr-only"> : {{ t.done ? 'fait' : 'à faire' }}</span></strong>
                  <small>{{ t.done ? day(t) : t.hint }}</small>
                </span>
                @if (!t.done && canOpen(t.path)) {
                  <a class="btn" [class.btn--primary]="isNext(t)" [class.btn--secondary]="!isNext(t)" [routerLink]="t.path">{{ isNext(t) ? 'Commencer' : 'Ouvrir' }}</a>
                }
              </li>
            }
          </ol>
          @if (steps().length) {
            <details class="fd__tips">
              <summary>Repères de votre métier</summary>
              <ol>@for (s of steps(); track $index) { <li>{{ s }}</li> }</ol>
            </details>
          }
        } @else {
          <ol class="fd__tips-list">
            @for (s of steps(); track $index) { <li><span class="fd__mark" aria-hidden="true">{{ $index + 1 }}</span><span>{{ s }}</span></li> }
          </ol>
        }
        <span class="fd__foot">Guide complet : <a [routerLink]="['/aide', chapter().slug]">Aide · {{ chapter().title }}</a></span>
      </section>
    }
  `,
  styles: `
    .fd { border-color: var(--color-accent-border); }
    .fd__head { display: flex; align-items: center; flex-wrap: wrap; gap: var(--space-2) var(--space-3); }
    .fd__head strong { display: flex; align-items: center; gap: var(--space-2-5); font-size: var(--text-lg); }
    .fd__head mc-icon { color: var(--color-accent-text); }
    .fd__count { color: var(--color-text-secondary); font-size: var(--text-sm); white-space: nowrap; }
    .fd__hide { margin-left: auto; }
    .fd__bar { height: 6px; border-radius: var(--radius-full); background: var(--color-sunken); overflow: hidden; }
    .fd__bar span { display: block; height: 100%; border-radius: inherit; background: var(--color-accent); transition: width var(--duration-base, 200ms) ease; }
    .fd__list, .fd__tips-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .fd__task, .fd__tips-list li { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2-5) var(--space-3); border-radius: var(--radius-md); background: var(--color-surface-2); font-size: var(--text-sm); }
    .fd__task--next { background: var(--color-accent-tint); box-shadow: inset 3px 0 0 var(--color-accent); }
    .fd__task--done { color: var(--color-text-secondary); }
    .fd__task--done strong { font-weight: var(--font-weight-medium); text-decoration: line-through; text-decoration-color: var(--color-border-strong); }
    .fd__mark { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border-radius: 50%; background: var(--color-surface); border: 1px solid var(--color-border-strong); color: var(--color-text-secondary); font-size: var(--text-xs); font-weight: var(--font-weight-extrabold); }
    .fd__task--next .fd__mark, .fd__tips-list .fd__mark { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-on-accent); }
    .fd__task--done .fd__mark { background: var(--color-success-tint); border-color: var(--color-success); color: var(--color-success-text); }
    .fd__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
    .fd__text strong { font-size: var(--text-base); }
    .fd__text small { color: var(--color-text-secondary); font-size: var(--text-sm); overflow-wrap: anywhere; }
    .fd__tips { font-size: var(--text-sm); color: var(--color-text-secondary); }
    .fd__tips summary { cursor: pointer; }
    .fd__tips ol { margin: var(--space-2) 0 0; padding-left: var(--space-5); display: flex; flex-direction: column; gap: var(--space-1); }
    .fd__foot { color: var(--color-text-secondary); font-size: var(--text-sm); }
    @media (max-width: 767px) { .fd__task { flex-wrap: wrap; } .fd__text { flex: 1 1 calc(100% - 40px); } .fd__task .btn { margin-left: 38px; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FirstDayComponent {
  protected readonly guide = inject(GuideService);
  protected readonly onboarding = inject(OnboardingService);
  private readonly model = inject(NavModel);

  /** Repères statiques du chapitre d'aide du métier (repli sans réponse du serveur, et « Repères » sous la liste). */
  readonly steps = input<string[]>([]);
  readonly chapter = input.required<{ slug: string; title: string }>();

  protected readonly tasks = this.onboarding.tasks;
  protected readonly percent = computed(() => (this.onboarding.total() ? Math.round((this.onboarding.done() / this.onboarding.total()) * 100) : 0));
  /** Écrans que la personne peut ouvrir (la liste du menu) : un geste n'est un lien que s'il mène à l'un d'eux. */
  private readonly openable = computed(() => new Set(this.model.visible().map((i) => i.path)));

  constructor() {
    this.onboarding.load();
  }

  protected isNext(t: FirstDayTask): boolean {
    return this.onboarding.next()?.key === t.key;
  }

  protected canOpen(path: string): boolean {
    return this.openable().has(path);
  }

  protected day(t: FirstDayTask): string {
    return doneDay(t.done_at);
  }
}
