import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BADGE_TONE, BadgeTone, GROUP_LABEL, NavItem } from '../../core/navigation/nav.config';
import { badgeText } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from '../../layout/shell/nav-model.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

const TONE_ORDER: Record<BadgeTone, number> = { alert: 0, todo: 1, info: 2 };
const STATUS: Record<BadgeTone, string> = { alert: 'danger', todo: 'warning', info: 'info' };

/**
 * Accueil : ce qui demande l'attention de la personne maintenant (pastilles de son quotidien, le plus urgent d'abord) et ses écrans
 * du métier. Tout vient du modèle du menu (`NavModel`) : mêmes droits d'agir, mêmes compteurs que la barre latérale.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, IconComponent],
  template: `
    <div class="page">
      <div>
        <span class="page__eyebrow">{{ identity() }}</span>
        <h1 class="page__title">Bonjour {{ auth.user()?.name }}</h1>
      </div>

      <section aria-labelledby="home-todo">
        <h2 id="home-todo" class="home__h">À traiter maintenant</h2>
        @if (attention().length) {
          <ul class="home__list">
            @for (a of attention(); track a.item.path) {
              <li>
                <a class="home__row" [routerLink]="a.item.path">
                  <mc-icon [name]="a.item.icon" aria-hidden="true"></mc-icon>
                  <span class="home__label">{{ a.item.label }}<small>{{ group(a.item) }}</small></span>
                  <span class="status" [class]="'status status--' + a.status">{{ a.text }}<span class="sr-only"> en attente</span></span>
                </a>
              </li>
            }
          </ul>
        } @else {
          <p class="notice notice--success" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Rien d’urgent pour le moment.</p>
        }
      </section>

      @if (principal().length) {
        <section aria-labelledby="home-screens">
          <h2 id="home-screens" class="home__h">Vos écrans</h2>
          <div class="home__cards">
            @for (item of principal(); track item.path) {
              <a class="panel home__card" [routerLink]="item.path">
                <mc-icon [name]="item.icon" aria-hidden="true"></mc-icon>
                <strong>{{ item.label }}</strong>
                <small>{{ group(item) }}</small>
              </a>
            }
          </div>
        </section>
      }

      <p class="home__foot">
        Un autre écran ? Appuyez sur <kbd>Ctrl</kbd> + <kbd>K</kbd> pour le chercher, ou ouvrez « Autres écrans » dans le menu.
        <a routerLink="/aide">Centre d’aide</a>
      </p>
    </div>
  `,
  styles: `
    .home__h { margin: 0 0 var(--space-2); color: var(--color-text-tertiary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .home__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .home__row { display: flex; align-items: center; gap: var(--space-3); min-height: var(--control-h); padding: var(--space-2) var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: inherit; text-decoration: none; }
    .home__row:hover, .home__card:hover { background: var(--color-accent-tint); border-color: var(--color-accent-border); }
    .home__row:focus-visible, .home__card:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .home__label { flex: 1; min-width: 0; display: flex; flex-direction: column; font-weight: var(--font-weight-semibold); }
    small { color: var(--color-text-secondary); font-size: var(--text-sm); font-weight: var(--font-weight-regular); }
    .home__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: var(--space-3); }
    .home__card { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-4); color: inherit; text-decoration: none; }
    .home__card mc-icon { font-size: var(--text-xl); color: var(--color-accent); }
    .home__foot { margin: 0; color: var(--color-text-secondary); font-size: var(--text-sm); }
    kbd { padding: 1px 6px; border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm); background: var(--color-sunken); font-size: var(--text-xs); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
  private readonly model = inject(NavModel);

  protected readonly identity = computed(() => [this.auth.user()?.fonction, this.auth.user()?.service].filter(Boolean).join(' · '));
  protected readonly principal = this.model.principal;

  /** Écrans du quotidien dont la pastille n'est pas à zéro, le plus urgent d'abord (rouge, puis à traiter, puis information). */
  protected readonly attention = computed(() =>
    this.model.daily()
      .filter((item) => item.badge && this.model.badge(item) > 0)
      .map((item) => {
        const tone = BADGE_TONE[item.badge!];
        return { item, tone, status: STATUS[tone], text: badgeText(this.model.badge(item)) };
      })
      .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]),
  );

  protected group(item: NavItem): string {
    return GROUP_LABEL[item.group];
  }
}
