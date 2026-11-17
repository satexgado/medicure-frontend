import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { HANDOVER_REFRESH_MS, HandoverService } from './releve.service';
import { ReleveCardComponent } from './releve-card.component';
import { HandoverCard } from './releve.model';
import { whenText } from './releve.util';

/**
 * « Relève » : ce qui a changé chez mes patients depuis la dernière équipe, patient par patient, le plus urgent d'abord. On relève un patient
 * d'un clic (état personnel : un fait nouveau le remet « à relever »), puis « J'ai pris la relève » enregistre l'heure : la prochaine fois,
 * « depuis ma dernière relève » commence là. Rien n'est calculé ici : le serveur détient la définition (voir `HandoverBoard`) et ne renvoie
 * que les familles que le compte a le droit de lire. Relu chaque minute (sans nouvelle trace d'audit).
 */
@Component({
  selector: 'app-releve',
  imports: [IconComponent, ReleveCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page page--wide rl">
      <div class="page__head rl__noprint">
        <div>
          <span class="page__eyebrow">Mis à jour à {{ generated() }}</span>
          <h1 class="page__title">Relève</h1>
        </div>
        <div class="rl__tools">
          @if (board(); as b) {
            @if (b.can_mine) {
              <div class="segmented" role="group" aria-label="Étendue">
                <button type="button" [class.segmented--on]="b.scope === 'mine'" [attr.aria-pressed]="b.scope === 'mine'" (click)="setScope('mine')">Mes patients</button>
                <button type="button" [class.segmented--on]="b.scope === 'all'" [attr.aria-pressed]="b.scope === 'all'" (click)="setScope('all')">Tous</button>
              </div>
            }
          }
          <button type="button" class="btn btn--secondary" (click)="print()"><mc-icon name="print" aria-hidden="true"></mc-icon>Imprimer</button>
        </div>
      </div>

      @if (service.failed() && !board()) {
        <div class="empty" role="alert"><strong>La relève n’a pas pu être chargée</strong><span>Vérifiez votre connexion puis réessayez.</span><button type="button" class="btn btn--secondary" (click)="service.load()">Réessayer</button></div>
      }

      @if (board(); as b) {
        <p class="rl__printhead">Relève du {{ generated() }} · depuis {{ since() }} · {{ b.summary.patients }} patient{{ b.summary.patients > 1 ? 's' : '' }}</p>
        <div class="panel rl__bar rl__noprint">
          <label class="rl__window"><span>Depuis</span>
            <select [value]="b.window" (change)="setWindow($any($event.target).value)" aria-label="Fenêtre de la relève">
              @for (w of b.windows; track w.key) { <option [value]="w.key" [selected]="w.key === b.window">{{ w.label }} ({{ whenOf(w.since) }})</option> }
            </select>
          </label>
          <ul class="rl__stats" aria-label="Résumé">
            <li><strong class="mono">{{ b.summary.patients }}</strong> patient{{ b.summary.patients > 1 ? 's' : '' }}</li>
            <li class="rl__stat--red"><strong class="mono">{{ b.summary.red }}</strong> en alerte</li>
            <li class="rl__stat--amber"><strong class="mono">{{ b.summary.amber }}</strong> à surveiller</li>
            <li><strong class="mono">{{ b.summary.quiet }}</strong> sans changement</li>
          </ul>
          <div class="rl__progress" role="progressbar" aria-label="Patients relevés" [attr.aria-valuenow]="relevedCount()" aria-valuemin="0" [attr.aria-valuemax]="b.summary.patients">
            <span [style.width.%]="b.summary.patients ? (relevedCount() / b.summary.patients) * 100 : 0"></span>
          </div>
          <small class="rl__muted">{{ relevedCount() }} sur {{ b.summary.patients }} relevés@if (b.last_handover; as l) { · dernière relève prise {{ whenOf(l.at) }} }</small>
        </div>

        @if (service.taken(); as t) {
          <p class="notice notice--success rl__noprint" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>
            <span>Relève prise à {{ whenOf(t.at) }} : {{ t.patients }} patient{{ t.patients > 1 ? 's' : '' }}. La prochaine fois, « Depuis ma dernière relève » repartira de là.</span></p>
        }

        @if (!b.patients.length) {
          <div class="empty"><strong>Personne à relever</strong>
            <span>@if (b.scope === 'mine') { Aucun patient hospitalisé ni aux urgences n’est sous votre responsabilité. } @else { Aucun séjour en cours ni passage ouvert aux urgences. }</span>
            @if (b.scope === 'mine') { <button type="button" class="btn btn--secondary" (click)="setScope('all')">Voir tous les patients</button> }
          </div>
        } @else {
          <div class="rl__listhead rl__noprint">
            <h2>À relever <span class="status">{{ todo().length }}</span></h2>
            <span class="rl__muted"><button type="button" class="rl__link" (click)="openAll(true)">Tout déplier</button> · <button type="button" class="rl__link" (click)="openAll(false)">Tout replier</button></span>
          </div>
          <div class="rl__list">
            @for (c of todo(); track c.key) {
              <app-releve-card [card]="c" [today]="b.generated_at.slice(0, 10)" [open]="isOpen(c)" (toggled)="toggle(c)" (reviewed)="service.setReviewed(c, $event)" />
            } @empty { <p class="notice notice--success rl__noprint"><mc-icon name="check_circle" aria-hidden="true"></mc-icon><span>Tous les patients sont relevés.</span></p> }
          </div>
          @if (done().length) {
            <div class="rl__listhead rl__noprint">
              <h2><button type="button" class="rl__link" [attr.aria-expanded]="showDone()" (click)="showDone.set(!showDone())"><mc-icon [name]="showDone() ? 'expand_less' : 'expand_more'" aria-hidden="true"></mc-icon>Déjà relevés <span class="status status--success">{{ done().length }}</span></button></h2>
            </div>
            @if (showDone()) {
              <div class="rl__list">
                @for (c of done(); track c.key) { <app-releve-card [card]="c" [today]="b.generated_at.slice(0, 10)" [open]="isOpen(c)" (toggled)="toggle(c)" (reviewed)="service.setReviewed(c, $event)" /> }
              </div>
            }
          }
          @if (todo().length) {
          <div class="rl__take rl__noprint">
            @if (confirming()) {
              <span>@if (urgentLeft() > 0) { <strong>{{ urgentLeft() }} patient{{ urgentLeft() > 1 ? 's' : '' }} en alerte non relevé{{ urgentLeft() > 1 ? 's' : '' }}.</strong> } Marquer les {{ todo().length }} patients comme relevés ?</span>
              <button type="button" class="btn btn--primary" [disabled]="service.acknowledging()" (click)="confirm()">Oui, j’ai pris la relève</button>
              <button type="button" class="btn btn--secondary" (click)="confirming.set(false)">Annuler</button>
            } @else {
              <button type="button" class="btn btn--primary btn--lg" [disabled]="!todo().length" (click)="confirming.set(true)"><mc-icon name="handover" aria-hidden="true"></mc-icon>J’ai pris la relève</button>
              <small class="rl__muted">Marque tous les patients ci-dessus comme relevés et note l’heure.</small>
            }
          </div>
          }
        }
      } @else if (!service.failed()) {
        <p class="rl__muted" role="status">Chargement de la relève…</p>
      }
    </div>
  `,
  styles: `
    :host { display: block; }
    .rl { display: flex; flex-direction: column; gap: var(--space-4); }
    .rl__tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); }
    .rl__bar { display: grid; gap: var(--space-2); padding: var(--space-3) var(--space-4); }
    .rl__window { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); font-weight: var(--font-weight-semibold); }
    .rl__window select { min-width: 0; max-width: 100%; }
    .rl__stats { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-5); font-size: var(--text-sm); color: var(--color-text-secondary); }
    .rl__stats strong { color: var(--color-text); font-size: var(--text-lg); }
    .rl__stat--red strong { color: var(--color-danger-text); }
    .rl__stat--amber strong { color: var(--color-warning-text); }
    .rl__progress { height: 6px; border-radius: var(--radius-full); background: var(--color-sunken); overflow: hidden; }
    .rl__progress span { display: block; height: 100%; background: var(--color-accent); transition: width var(--duration-base, .2s); }
    .rl__muted { color: var(--color-text-tertiary); font-size: var(--text-sm); }
    .rl__listhead { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); }
    .rl__listhead h2 { margin: 0; display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-lg); }
    .rl__link { display: inline-flex; align-items: center; gap: var(--space-1); padding: 0; border: 0; background: none; color: var(--color-accent-text); font: inherit; cursor: pointer; }
    .rl__link:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .rl__list { display: grid; gap: var(--space-2); }
    .rl__take { position: sticky; bottom: var(--space-3); z-index: 2; display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); padding: var(--space-3) var(--space-4); border: 1px solid var(--color-accent-border); border-radius: var(--radius-lg); background: var(--color-surface); box-shadow: var(--shadow-md, 0 4px 14px rgb(0 0 0 / 12%)); }
    .rl__printhead { display: none; margin: 0; font-weight: var(--font-weight-bold); }
    @media (max-width: 767px) { .rl__take .btn { flex: 1 1 100%; } }
    @media print { :host { position: absolute; left: 0; top: 0; width: 100%; } :host, :host * { visibility: visible; } .rl__noprint { display: none !important; } .rl__printhead { display: block; } }
  `,
})
export class ReleveComponent {
  protected readonly service = inject(HandoverService);
  private readonly prefs = inject(PreferencesService);

  protected readonly board = this.service.board;
  protected readonly confirming = signal(false);
  protected readonly showDone = signal(false);
  /** Choix de dépliage de la personne ; sans choix, les patients en alerte ou à surveiller s'ouvrent d'eux-mêmes. */
  private readonly overrides = signal<ReadonlyMap<string, boolean>>(new Map());
  private readonly printAll = signal(false);

  protected readonly todo = computed(() => (this.board()?.patients ?? []).filter((p) => !p.reviewed));
  protected readonly done = computed(() => (this.board()?.patients ?? []).filter((p) => p.reviewed));
  protected readonly relevedCount = computed(() => this.done().length);
  protected readonly urgentLeft = computed(() => this.todo().filter((p) => p.attention === 'red').length);
  protected readonly generated = computed(() => whenText(this.board()?.generated_at) || '—');
  protected readonly since = computed(() => whenText(this.board()?.since));

  constructor() {
    // Étendue mémorisée sur le compte (un praticien qui veut tout voir le retrouve à chaque ouverture).
    const scope = this.prefs.view('releve:scope');
    this.service.load(scope === 'all' ? { scope: 'all' } : {});
    const refresh = () => { if (document.visibilityState === 'visible') this.service.load({ refresh: true }); };
    const timer = window.setInterval(refresh, HANDOVER_REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); });
  }

  protected whenOf(iso: string): string {
    return whenText(iso);
  }

  protected setWindow(key: string): void {
    this.service.taken.set(null);
    this.service.load({ window: key });
  }

  protected setScope(scope: 'mine' | 'all'): void {
    this.prefs.setView('releve:scope', scope === 'all' ? 'all' : null);
    this.service.load({ scope });
  }

  protected isOpen(c: HandoverCard): boolean {
    return this.printAll() || (this.overrides().get(c.key) ?? (c.attention === 'red' || c.attention === 'amber'));
  }

  protected toggle(c: HandoverCard): void {
    const open = this.isOpen(c);
    this.overrides.update((m) => new Map(m).set(c.key, !open));
  }

  protected openAll(open: boolean): void {
    this.overrides.set(new Map((this.board()?.patients ?? []).map((p) => [p.key, open])));
  }

  protected confirm(): void {
    this.service.acknowledge();
    this.confirming.set(false);
  }

  /** Papier : tout le monde déplié, puis l'impression du navigateur (la relève sur papier reste l'usage dans beaucoup de services). */
  protected print(): void {
    this.printAll.set(true);
    this.showDone.set(true);
    setTimeout(() => {
      window.print();
      this.printAll.set(false);
    }, 80);
  }
}
