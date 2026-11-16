import { Permission } from '../../core/models/auth/permission.enum';
import { FlowStore } from '../parcours/flow.store';
import { NextUpService } from '../parcours/next-up.service';
import { minutesText } from '../parcours/flow.model';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { GuideService } from '../../core/guide/guide.service';
import { BADGE_ACTION, BADGE_TONE, BadgeTone, GROUP_LABEL, NavItem } from '../../core/navigation/nav.config';
import { badgeText } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from '../../layout/shell/nav-model.service';
import { RoleSignalsService, SIGNAL_ENTRY_RIGHTS } from '../../core/signals/role-signals.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

const TONE_ORDER: Record<BadgeTone, number> = { alert: 0, todo: 1, info: 2 };
const STATUS: Record<BadgeTone, string> = { alert: 'danger', todo: 'warning', info: 'info' };

interface Chapter {
  slug: string;
  title: string;
  first_steps?: string[];
}

/** Chapitre d'aide du métier d'une entrée de menu (les premiers pas de la carte viennent de ce chapitre). */
function chapterSlug(item: NavItem | undefined): string {
  if (!item) return 'demarrer';
  switch (item.group) {
    case 'agenda': return 'secretariat';
    case 'patients': return 'patients';
    case 'soins': return item.path.startsWith('/medecin') ? 'medecin' : 'infirmier';
    case 'labo': return 'laboratoire';
    case 'imagerie': return item.path.startsWith('/bloc') ? 'bloc' : item.path.startsWith('/maternite') ? 'maternite' : 'imagerie';
    case 'hospit': return item.path.startsWith('/urgences') ? 'urgences' : 'hospitalisation';
    case 'pharmacie': return 'pharmacie';
    case 'caisse': return 'caisse';
    case 'compta': return 'comptabilite';
    case 'domicile': return 'domicile';
    case 'direction': return 'direction';
    case 'qualite': return 'qualite';
    case 'rh': return 'rh';
    case 'admin': return item.path.startsWith('/admin/referentiels') ? 'referentiels' : 'administration';
    default: return 'demarrer';
  }
}

/**
 * Accueil par profil : « À traiter maintenant » (écrans du quotidien dont la pastille n'est pas à zéro, le plus urgent d'abord, avec leur
 * premier élément et le bouton qui ouvre l'écran), carte « Premiers pas » en mode découverte, encart « votre profil consulte » et
 * « Vos écrans ». Tout vient de `NavModel` : mêmes droits d'agir, mêmes compteurs que la barre latérale.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, IconComponent],
  template: `
    <div class="page home">
      <div>
        <span class="page__eyebrow">{{ identity() }}</span>
        <h1 class="page__title">Bonjour {{ auth.user()?.name }}</h1>
      </div>

      @if (guide.enabled() && steps().length) {
        <section class="panel home__first" aria-labelledby="home-first">
          <div class="home__first-head">
            <strong id="home-first"><mc-icon name="menu_book" aria-hidden="true"></mc-icon>Premiers pas</strong>
            <button type="button" class="btn btn--ghost btn--sm" (click)="guide.set(false)">Masquer</button>
          </div>
          <ol class="home__steps">
            @for (s of steps(); track $index) {
              <li><span class="home__n" aria-hidden="true">{{ $index + 1 }}</span><span>{{ s }}</span></li>
            }
          </ol>
          <span class="home__hint">
            Guide complet : <a [routerLink]="['/aide', chapter().slug]">Aide · {{ chapter().title }}</a><span class="home__keys"> · Tous les écrans : <kbd>Ctrl</kbd> + <kbd>K</kbd></span>
          </span>
        </section>
      }

      @if (next.enabled()) {
        <section aria-labelledby="home-post">
          <h2 id="home-post" class="home__h">À votre poste</h2>
          @if (post().count) {
            <div class="panel home__post">
              <p class="home__post-sum"><strong>{{ post().count }} patient{{ post().count > 1 ? 's' : '' }} à votre poste</strong><span>le plus ancien : {{ minutes(post().oldest) }}</span>@if (next.first(); as f) { <button type="button" class="btn btn--primary" (click)="next.go(f)" [attr.title]="f.action.title">Commencer par {{ f.name }} →</button> }<a class="btn btn--secondary" routerLink="/parcours">Voir le parcours</a></p>
              <ul class="home__post-chips">
                @for (c of post().chips; track $index) {
                  <li><button type="button" class="home__chip" [class.home__chip--late]="c.late" [attr.title]="c.action.title" (click)="next.go(c)"><strong>{{ c.name }}</strong><small>{{ c.station }}{{ c.hint ? ' · ' + c.hint : '' }}</small><span class="home__verb">{{ c.action.label }} →</span><span class="mono">{{ minutes(c.minutes) }}</span></button></li>
                }
              </ul>
            </div>
          } @else {
            <p class="notice notice--success" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Personne n’attend à votre poste. <a routerLink="/parcours">Voir tout l’établissement</a></p>
          }
        </section>
      }

      <section aria-labelledby="home-todo">
        <h2 id="home-todo" class="home__h">À traiter maintenant</h2>
        @if (attention().length) {
          <ul class="home__list">
            @for (a of attention(); track a.item.path) {
              <li class="home__row">
                <mc-icon [name]="a.item.icon" aria-hidden="true"></mc-icon>
                <span class="home__label">{{ a.item.label }}@if (a.first) { <small>{{ a.first }}</small> }</span>
                <span class="status" [class]="'status status--' + a.status">{{ a.text }}<span class="sr-only"> en attente</span></span>
                <a class="btn btn--secondary" [routerLink]="a.item.path">{{ a.action }}</a>
              </li>
            }
          </ul>
        } @else {
          <p class="notice notice--success" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Rien d’urgent pour le moment.</p>
        }
      </section>

      @if (readOnly().length) {
        <p class="notice notice--plain" role="note">
          <mc-icon name="visibility" aria-hidden="true"></mc-icon>
          <span><strong>Votre profil consulte, il n’agit pas, sur ces écrans :</strong> {{ readOnly().join(', ') }} (menu « Autres écrans »). Pour saisir, il faut le droit « … · modifier » du module : adressez-vous à l’administrateur.</span>
        </p>
      }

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
        <span class="home__keys">Un autre écran ? Appuyez sur <kbd>Ctrl</kbd> + <kbd>K</kbd> pour le chercher, ou ouvrez « Autres écrans » dans le menu.</span>
        <span class="home__touch">Un autre écran ? Ouvrez « Autres écrans » dans le menu ou touchez la loupe.</span>
        <a routerLink="/aide">Centre d’aide</a>
        @if (!guide.enabled()) { · <button type="button" class="home__link" (click)="guide.set(true)">Réafficher les premiers pas</button> }
      </p>
    </div>
  `,
  styles: `
    .home__h { margin: 0 0 var(--space-2); color: var(--color-text-tertiary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .home__post { gap: var(--space-3); }
    .home__post-sum { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; margin: 0; }
    .home__post-sum span { flex: 1; color: var(--color-text-secondary); }
    .home__post-chips { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .home__chip { display: flex; align-items: center; gap: var(--space-3); min-height: var(--control-h); padding: var(--space-1) var(--space-3); border: 1px solid var(--color-border); border-left: 4px solid var(--color-accent); border-radius: var(--radius-md); background: var(--color-surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .home__chip:disabled { cursor: default; }
    .home__verb { color: var(--color-accent-text); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
    .home__chip small { color: var(--color-text-secondary); }
    .home__chip--late { border-left-color: var(--color-danger); }
    .home__chip--late .mono { color: var(--color-danger-text); font-weight: var(--font-weight-bold); }
    .home__first { border-color: var(--color-accent-border); }
    .home__first-head { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); }
    .home__first-head strong { display: flex; align-items: center; gap: var(--space-2-5); font-size: var(--text-lg); }
    .home__first-head mc-icon { color: var(--color-accent-text); }
    .home__steps { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-3); }
    .home__steps li { display: flex; gap: var(--space-2-5); padding: var(--space-3); border-radius: var(--radius-md); background: var(--color-surface-2); font-size: var(--text-sm); }
    .home__n { flex: none; width: 26px; height: 26px; display: grid; place-items: center; border-radius: 50%; background: var(--color-accent); color: var(--color-on-accent); font-size: var(--text-xs); font-weight: var(--font-weight-extrabold); }
    .home__hint, .home__foot { color: var(--color-text-secondary); font-size: var(--text-sm); margin: 0; }
    .home__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-2); }
    .home__row { display: flex; align-items: center; gap: var(--space-3); min-height: 60px; padding: var(--space-2-5) var(--space-4); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); }
    .home__row > mc-icon { font-size: var(--text-lg); color: var(--color-text-secondary); }
    .home__label { flex: 1; min-width: 0; display: flex; flex-direction: column; font-weight: var(--font-weight-semibold); }
    .home__label small, .home__card small { color: var(--color-text-secondary); font-size: var(--text-sm); font-weight: var(--font-weight-regular); overflow-wrap: anywhere; }
    .home__cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: var(--space-3); }
    .home__card { display: flex; flex-direction: column; gap: var(--space-1); padding: var(--space-4); color: inherit; text-decoration: none; }
    .home__card:hover { background: var(--color-accent-tint); border-color: var(--color-accent-border); }
    .home__card:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .home__card mc-icon { font-size: var(--text-xl); color: var(--color-accent); }
    .home__link { padding: 0; border: 0; background: none; color: var(--color-accent-text); font: inherit; cursor: pointer; text-decoration: underline; }
    /* Un téléphone n'a pas de clavier : les raccourcis ne s'écrivent pas, et leur variante tactile prend leur place. */
    .home__touch { display: none; }
    @media (pointer: coarse) { .home__keys { display: none; } .home__touch { display: inline; } }
    kbd { padding: 1px 6px; border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm); background: var(--color-sunken); font-size: var(--text-xs); }
    @media (max-width: 767px) { .home__steps { grid-template-columns: 1fr; } .home__row { flex-wrap: wrap; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
  protected readonly guide = inject(GuideService);
  private readonly model = inject(NavModel);
  protected readonly flow = inject(FlowStore);
  /** « Suivant » : le premier patient de ma file, dans l'ordre décidé par le serveur. */
  protected readonly next = inject(NextUpService);
  protected readonly minutes = minutesText;

  /**
   * Patients à MON poste : la file de « Suivant » (stations où mon geste est le suivant, ordre décidé par le serveur), jamais une liste
   * à part — le premier de cette liste EST « Commencer par … ». Le nombre vient du serveur (`next_total`), les pastilles sont les six premières.
   */
  protected readonly post = computed(() => {
    const chips = this.next.queue().map((c) => ({ ...c, station: c.station_label, key: c.station }));
    return { count: Math.max(this.flow.board()?.next_total ?? 0, chips.length), oldest: chips.reduce((m, c) => Math.max(m, c.minutes), 0), chips: chips.slice(0, 6) };
  });
  private readonly http = inject(HttpClient);
  private readonly chapters = signal<Chapter[]>([]);

  protected readonly identity = computed(() => [this.auth.user()?.fonction, this.auth.user()?.service].filter(Boolean).join(' · '));
  protected readonly principal = this.model.principal;
  protected readonly readOnly = this.model.readOnlyGroups;

  /** Chapitre d'aide du premier écran de « Principal » (sinon « Se connecter… »). */
  protected readonly chapter = computed<Chapter>(() => {
    const slug = chapterSlug(this.principal()[0]);
    const list = this.chapters();
    return list.find((c) => c.slug === slug && c.first_steps?.length) ?? list.find((c) => c.slug === 'demarrer') ?? { slug: 'demarrer', title: 'Premiers pas' };
  });
  protected readonly steps = computed(() => this.chapter().first_steps ?? []);

  /** Écrans du quotidien dont la pastille n'est pas à zéro, le plus urgent d'abord (rouge, puis à traiter, puis information). */
  protected readonly attention = computed(() =>
    this.model.daily()
      .filter((item) => item.badge && this.model.badge(item) > 0)
      .map((item) => {
        const tone = BADGE_TONE[item.badge!];
        return { item, tone, status: STATUS[tone], text: badgeText(this.model.badge(item)), first: this.model.first(item), action: BADGE_ACTION[item.badge!] };
      })
      .sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone]),
  );

  private readonly roleSignals = inject(RoleSignalsService);

  constructor() {
    this.flow.load();
    // L'accueil montre des chiffres frais : on relit les signaux du métier à l'ouverture.
    if (this.auth.hasAnyPermission(SIGNAL_ENTRY_RIGHTS)) this.roleSignals.refresh();
    // Textes des premiers pas : ceux de l'aide en ligne (chapitres filtrés par droit comme l'aide ; absents = carte masquée).
    this.http.get<Chapter[]>('/help/chapters.json').subscribe({ next: (c) => this.chapters.set(c), error: () => undefined });
  }

  protected group(item: NavItem): string {
    return GROUP_LABEL[item.group];
  }
}
