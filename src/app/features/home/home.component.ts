import { Permission } from '../../core/models/auth/permission.enum';
import { FlowStore } from '../parcours/flow.store';
import { NextUpService } from '../parcours/next-up.service';
import { minutesText } from '../parcours/flow.model';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { GuideService } from '../../core/guide/guide.service';
import { HOME_BLOCK_LABEL, homeLayout, moveBlock } from '../../core/preferences/home-layout';
import { HomeBlockKey, PreferencesService } from '../../core/preferences/preferences.service';
import { BADGE_ACTION, BADGE_TONE, BadgeTone, GROUP_LABEL, MAX_PINS, NavItem, isPinnable } from '../../core/navigation/nav.config';
import { badgeText } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { NavModel } from '../../layout/shell/nav-model.service';
import { SidebarState } from '../../layout/shell/sidebar-state.service';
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
      <div class="home__head">
        <div>
          <span class="page__eyebrow">{{ identity() }}</span>
          <h1 class="page__title">Bonjour {{ auth.user()?.name }}</h1>
        </div>
        <button type="button" class="btn btn--secondary home__perso" [class.home__perso--on]="editing()" [attr.aria-pressed]="editing()" (click)="editing.set(!editing())">
          <mc-icon [name]="editing() ? 'check' : 'tune'" aria-hidden="true"></mc-icon>{{ editing() ? 'Terminé' : 'Personnaliser' }}
        </button>
      </div>

      @if (editing()) {
        <section class="panel home__edit" aria-labelledby="home-edit">
          <strong id="home-edit">Mon accueil, à ma façon</strong>
          <p class="home__hint">Ordre, blocs masqués, écrans épinglés et écran de démarrage : <strong>ces choix suivent votre compte</strong> sur tous vos appareils. Ils ne changent rien à vos droits.</p>
          <label class="home__start">
            <span>Ouvrir l’application sur</span>
            <select class="select" [value]="landing()" (change)="setLanding($any($event.target).value)">
              <option value="">L’accueil (cette page)</option>
              @for (o of landingOptions(); track o.path) { <option [value]="o.path" [selected]="o.path === landing()">{{ o.group }} · {{ o.label }}</option> }
            </select>
          </label>
          <div class="home__edit-end">
            <button type="button" class="btn btn--ghost btn--sm" (click)="resetLayout()">Rétablir la disposition</button>
            <a class="btn btn--ghost btn--sm" routerLink="/compte">Tous mes réglages</a>
          </div>
        </section>
      }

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

      @for (b of blocks(); track b.key; let first = $first; let last = $last) {
        @if (editing()) {
          <div class="home__tools" role="group" [attr.aria-label]="'Disposition du bloc ' + label(b.key)">
            <strong>{{ label(b.key) }}</strong>
            @if (b.hidden) { <span class="status status--neutral">Masqué</span> }
            <span class="home__tools-end">
              <button type="button" class="btn btn--ghost btn--sm" [disabled]="first" [attr.aria-label]="'Monter le bloc ' + label(b.key)" (click)="move(b.key, -1)"><mc-icon name="arrow_upward" aria-hidden="true"></mc-icon></button>
              <button type="button" class="btn btn--ghost btn--sm" [disabled]="last" [attr.aria-label]="'Descendre le bloc ' + label(b.key)" (click)="move(b.key, 1)"><mc-icon name="arrow_downward" aria-hidden="true"></mc-icon></button>
              <button type="button" class="btn btn--ghost btn--sm" (click)="toggleHidden(b.key)"><mc-icon [name]="b.hidden ? 'visibility' : 'visibility_off'" aria-hidden="true"></mc-icon>{{ b.hidden ? 'Afficher' : 'Masquer' }}</button>
            </span>
          </div>
        }
        @if (!b.hidden) {
          @switch (b.key) {
            @case ('post') {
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
            @case ('todo') {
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
            }
            @case ('screens') {
              <section aria-labelledby="home-screens">
                <h2 id="home-screens" class="home__h">Vos écrans</h2>
                <div class="home__cards">
                  @for (item of principal(); track item.path) {
                    @if (editing()) {
                      <div class="panel home__card home__card--edit">
                        <mc-icon [name]="item.icon" aria-hidden="true"></mc-icon>
                        <strong>{{ item.label }}</strong>
                        <small>{{ group(item) }}{{ pinned(item) ? '' : ' · choisi pour votre métier' }}</small>
                        <span class="home__card-tools">
                          <button type="button" class="btn btn--ghost btn--sm" [attr.aria-pressed]="pinned(item)" [attr.title]="pinned(item) ? 'Retirer des écrans épinglés' : 'Épingler : cet écran reste en tête de votre menu'" (click)="togglePin(item)"><mc-icon [name]="pinned(item) ? 'keep' : 'keep_off'" aria-hidden="true"></mc-icon>{{ pinned(item) ? 'Épinglé' : 'Épingler' }}</button>
                          @if (pinned(item)) {
                            <button type="button" class="btn btn--ghost btn--sm" [attr.aria-label]="'Avancer ' + item.label" (click)="state.movePin(item.path, -1)"><mc-icon name="chevron_left" aria-hidden="true"></mc-icon></button>
                            <button type="button" class="btn btn--ghost btn--sm" [attr.aria-label]="'Reculer ' + item.label" (click)="state.movePin(item.path, 1)"><mc-icon name="chevron_right" aria-hidden="true"></mc-icon></button>
                          }
                        </span>
                      </div>
                    } @else {
                      <a class="panel home__card" [routerLink]="item.path">
                        <mc-icon [name]="item.icon" aria-hidden="true"></mc-icon>
                        <strong>{{ item.label }}</strong>
                        <small>{{ group(item) }}</small>
                      </a>
                    }
                  }
                </div>
                @if (editing() && addable().length) {
                  <label class="home__start home__add">
                    <span>Ajouter un écran</span>
                    <select class="select" (change)="pinNew($any($event.target))">
                      <option value="">Choisir un écran…</option>
                      @for (o of addable(); track o.path) { <option [value]="o.path">{{ group(o) }} · {{ o.label }}</option> }
                    </select>
                  </label>
                }
              </section>
            }
          }
        } @else if (b.key === 'todo' && urgentHidden() && !editing()) {
          <p class="notice notice--danger" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon><span>Du travail urgent vous attend (pastilles rouges du menu), mais le bloc « À traiter maintenant » est masqué. <button type="button" class="home__link" (click)="toggleHidden('todo')">Le réafficher</button></span></p>
        }
      }

      @if (readOnly().length) {
        <p class="notice notice--plain" role="note">
          <mc-icon name="visibility" aria-hidden="true"></mc-icon>
          <span><strong>Votre profil consulte, il n’agit pas, sur ces écrans :</strong> {{ readOnly().join(', ') }} (menu « Autres écrans »). Pour saisir, il faut le droit « … · modifier » du module : adressez-vous à l’administrateur.</span>
        </p>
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
    .home__head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); flex-wrap: wrap; }
    .home__perso--on { background: var(--color-accent-tint); border-color: var(--color-accent-border); color: var(--color-accent-text); }
    .home__edit { gap: var(--space-3); border-color: var(--color-accent-border); }
    .home__edit p { margin: 0; }
    .home__edit-end { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    .home__start { display: flex; flex-direction: column; gap: var(--space-1); max-width: 420px; font-size: var(--text-sm); }
    .home__start > span { font-weight: var(--font-weight-semibold); }
    .home__add { margin-top: var(--space-3); }
    .home__tools { display: flex; align-items: center; gap: var(--space-2); flex-wrap: wrap; padding: var(--space-1) var(--space-3); border: 1px dashed var(--color-accent-border); border-radius: var(--radius-md); background: var(--color-accent-tint); color: var(--color-accent-text); font-size: var(--text-sm); }
    .home__tools-end { margin-left: auto; display: inline-flex; gap: var(--space-1); }
    .home__card--edit { cursor: default; }
    .home__card--edit:hover { background: var(--color-surface); border-color: var(--color-border); }
    .home__card-tools { display: flex; gap: var(--space-1); flex-wrap: wrap; margin-top: var(--space-2); }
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
  private readonly prefs = inject(PreferencesService);
  private readonly toast = inject(ToastService);
  protected readonly state = inject(SidebarState);

  /** Mode « Personnaliser » : s'ouvre aussi par `?personnaliser=1` (lien de « Mon compte »). */
  protected readonly editing = signal(inject(ActivatedRoute).snapshot.queryParamMap.has('personnaliser'));

  /** Blocs que CE profil a (« À votre poste » seulement avec une file « Suivant »), dans l'ordre choisi par la personne. */
  protected readonly blocks = computed(() => {
    const available: HomeBlockKey[] = ['todo'];
    if (this.next.enabled()) available.push('post');
    if (this.principal().length > 0) available.push('screens');
    return homeLayout(this.prefs.prefs().home, available);
  });
  /** « À traiter » masqué alors qu'une pastille rouge existe : l'accueil le rappelle (personnaliser n'efface jamais l'urgence). */
  protected readonly urgentHidden = computed(() => this.attention().some((a) => a.tone === 'alert'));
  protected readonly landing = computed(() => {
    const saved = this.prefs.prefs().landing ?? '';
    return this.landingOptions().some((o) => o.path === saved) ? saved : '';
  });
  protected readonly landingOptions = this.model.landingChoices;
  /** Écrans qu'on peut encore ajouter à « Vos écrans » (visibles, pas déjà affichés). */
  protected readonly addable = computed(() => {
    const shown = new Set(this.principal().map((i) => i.path));
    return this.model.visible().filter((i) => isPinnable(i) && !shown.has(i.path));
  });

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

  protected label(key: HomeBlockKey): string {
    return HOME_BLOCK_LABEL[key];
  }

  protected pinned(item: NavItem): boolean {
    return this.state.isPinned(item.path);
  }

  protected togglePin(item: NavItem): void {
    if (!this.state.togglePin(item.path)) this.toast.error(`Vous pouvez épingler ${MAX_PINS} écrans au plus : retirez-en un d’abord.`);
  }

  protected pinNew(select: HTMLSelectElement): void {
    const path = select.value;
    select.value = '';
    if (path && !this.state.togglePin(path)) this.toast.error(`Vous pouvez épingler ${MAX_PINS} écrans au plus : retirez-en un d’abord.`);
  }

  protected move(key: HomeBlockKey, delta: -1 | 1): void {
    const order = moveBlock(this.blocks(), key, delta);
    if (order) this.prefs.patch({ home: { order, hidden: this.prefs.prefs().home?.hidden ?? [] } });
  }

  protected toggleHidden(key: HomeBlockKey): void {
    const home = this.prefs.prefs().home;
    const hidden = new Set(home?.hidden ?? []);
    if (hidden.has(key)) hidden.delete(key);
    else hidden.add(key);
    this.prefs.patch({ home: { order: home?.order ?? this.blocks().map((b) => b.key), hidden: [...hidden] } });
  }

  protected resetLayout(): void {
    this.prefs.patch({ home: null });
  }

  protected setLanding(path: string): void {
    this.prefs.patch({ landing: path || null });
  }
}
