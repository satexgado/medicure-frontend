import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { AuthService } from '../../core/services/auth.service';
import { PatientDrawerService } from '../../shared/patient-drawer/patient-drawer.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { CallService } from './call.service';
import { FLOW_REFRESH_MS, FlowStore } from './flow.store';
import { TicketPrintComponent } from '../../shared/ui/ticket-print/ticket-print.component';
import { FlowChip, FlowLane, STALE_MINUTES, minutesText } from './flow.model';
import { FlowAction, flowAction } from './flow-actions';

/**
 * « Qui est où ? » : l'établissement vu par le chemin du patient (accueil → médecin → examens → pharmacie → caisse), pas par module.
 * Les couloirs où la personne AGIT (« mes voies ») s'ouvrent en grand ; les autres restent compacts (nombre + attente la plus longue) mais
 * se déplient. Survoler un patient éclaire ses pastilles dans tous les couloirs ; un clic ouvre la fiche rapide (aucune écriture ici :
 * l'action reste dans l'écran du métier). Rafraîchi toutes les 30 s.
 */
@Component({
  selector: 'app-parcours',
  imports: [IconComponent, TicketPrintComponent],
  template: `
    <div class="page page--wide fl">
      <div class="page__head">
        <div>
          <span class="page__eyebrow">Aujourd’hui · mis à jour à {{ board()?.generated_at ?? '—' }}</span>
          <h1 class="page__title">Qui est où ?</h1>
        </div>
        @if (mineKeys().length) {
          <div class="segmented" role="group" aria-label="Étendue">
            <button type="button" [class.segmented--on]="!showAll()" [attr.aria-pressed]="!showAll()" (click)="setScope(false)">Mes voies</button>
            <button type="button" [class.segmented--on]="showAll()" [attr.aria-pressed]="showAll()" (click)="setScope(true)">Tout l’établissement</button>
          </div>
        }
      </div>

      @if (board()?.bottleneck; as b) {
        <p class="notice notice--warning" role="status">
          <mc-icon name="hourglass_top" aria-hidden="true"></mc-icon>
          <span><strong>Goulot du moment : {{ b.label }}</strong> · {{ minutes(b.average) }} d’attente en moyenne (au-delà de {{ b.delay }} min).</span>
        </p>
      }

      @if (staleCount() > 0) {
        <p class="notice notice--plain" role="note">
          <mc-icon name="history" aria-hidden="true"></mc-icon>
          <span><strong>{{ staleCount() }} passage{{ staleCount() > 1 ? 's' : '' }} ancien{{ staleCount() > 1 ? 's' : '' }} à clôturer</strong> : en attente depuis plus de {{ staleHours() }} h, sans doute partis. Ils ne comptent pas dans le goulot du moment.</span>
        </p>
      }

      @if (store.failed()) {
        <div class="empty" role="alert"><strong>Le parcours n’a pas pu être chargé</strong><span>Vérifiez votre connexion puis réessayez.</span><button type="button" class="btn btn--secondary" (click)="store.load()">Réessayer</button></div>
      } @else if (!board() && store.loaded()) {
        <div class="empty"><strong>Aucune étape à afficher</strong><span>Votre profil ne peut lire aucune étape du parcours des patients.</span></div>
      }

      @if (board(); as bd) {
        <div class="fl__lanes">
          @for (lane of shown(); track lane.key) {
            <section class="panel fl__lane" [class.fl__lane--mine]="lane.mine" [class.fl__lane--compact]="!isOpen(lane)" [attr.aria-label]="lane.label">
              <header class="fl__head">
                <button type="button" class="fl__title" [attr.aria-expanded]="isOpen(lane)" (click)="toggle(lane)">
                  <strong>{{ lane.label }}</strong>
                  <span class="fl__count">{{ lane.count }}</span>
                  @if (lane.mine) { <span class="fl__mine">à vous</span> }
                </button>
                @if (lane.late) { <span class="status status--danger">{{ lane.late }} long{{ lane.late > 1 ? 's' : '' }}</span> }
              </header>
              @if (!isOpen(lane)) {
                <small class="fl__muted">{{ lane.count ? 'Plus ancien : ' + minutes(lane.oldest) : 'Personne' }}</small>
              } @else {
                <ul class="fl__chips">
                  @for (c of lane.chips; track $index) {
                    <li class="fl__item"
                        (mouseenter)="highlight.set(c.patient_code)" (mouseleave)="highlight.set(null)">
                      <!-- Geste principal : l'action de l'étape (ou, à défaut, la fiche rapide) ; l'icône « fiche » reste à côté quand les deux existent. -->
                      <button type="button" class="fl__chip" [class.fl__chip--late]="c.late" [class.fl__chip--hl]="!!c.patient_code && highlight() === c.patient_code" [disabled]="!actionOf(lane, c) && !c.patient_code"
                        [attr.title]="actionOf(lane, c)?.title ?? (c.patient_code ? 'Ouvrir la fiche rapide' : 'Identité à compléter')"
                        (click)="go(lane, c)" (focus)="highlight.set(c.patient_code)" (blur)="highlight.set(null)">
                        <span class="fl__who"><strong>{{ c.name }}</strong><small>{{ sub(c) }}</small></span>
                        @if (lane.mine && actionOf(lane, c); as a) { <span class="fl__verb">{{ a.label }}<mc-icon name="arrow_forward" aria-hidden="true"></mc-icon></span> }
                        <span class="fl__time mono">{{ minutes(c.minutes) }}</span>
                      </button>
                      @if (lane.callable && c.patient_code) {
                        @if (c.ticket) {
                          <button type="button" class="fl__card fl__call" [class.fl__call--done]="!!c.called_at" [attr.aria-label]="'Annoncer le numéro ' + c.ticket + (c.called_at ? ' (déjà annoncé à ' + c.called_at + ')' : '')" [attr.title]="(c.called_at ? 'Annoncé à ' + c.called_at + ' · annoncer à nouveau le numéro ' : 'Annoncer le numéro ') + c.ticket + ' sur l’écran de la salle d’attente'" (click)="calls.call(lane.key, c)"><mc-icon name="campaign" aria-hidden="true"></mc-icon><span class="mono">{{ c.ticket }}</span></button>
                        } @else {
                          <button type="button" class="fl__card" [attr.aria-label]="'Donner un numéro à ' + c.name" title="Donner un numéro du jour (patient venu sans rendez-vous)" (click)="giveTicket(c)"><mc-icon name="print" aria-hidden="true"></mc-icon></button>
                        }
                      }
                      @if (actionOf(lane, c) && c.patient_code) {
                        <button type="button" class="fl__card" [attr.aria-label]="'Fiche rapide de ' + c.name" title="Ouvrir la fiche rapide" (click)="open(c)"><mc-icon name="id_card" aria-hidden="true"></mc-icon></button>
                      }
                    </li>
                  } @empty {
                    <li class="fl__muted">Personne à cette étape.</li>
                  }
                </ul>
              }
            </section>
          }
        </div>
        <p class="fl__foot">Les temps courent depuis l’entrée à l’étape. Une étape trop longue passe en rouge. Cliquez un patient pour sa fiche rapide.</p>
      }
    </div>
    @if (printed(); as n) { <mc-ticket-print [number]="n" (closed)="printed.set(null)" /> }
  `,
  styles: `
    .fl { display: flex; flex-direction: column; gap: var(--space-4); }
    .fl__lanes { display: flex; gap: var(--space-3); align-items: flex-start; overflow-x: auto; padding-bottom: var(--space-2); }
    .fl__lane { flex: 0 0 240px; gap: var(--space-2); padding: var(--space-3); }
    .fl__lane--mine { flex-basis: 280px; border-color: var(--color-accent-border); background: var(--color-accent-tint); }
    .fl__lane--compact { flex-basis: 170px; }
    .fl__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); }
    .fl__title { display: inline-flex; align-items: center; gap: var(--space-2); padding: 0; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; text-align: left; }
    .fl__count { min-width: 22px; padding: 0 var(--space-2); border-radius: var(--radius-full); background: var(--color-sunken); font-family: var(--font-mono); font-size: var(--text-xs); font-weight: var(--font-weight-bold); text-align: center; }
    .fl__mine { color: var(--color-accent-text); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
    .fl__muted { color: var(--color-text-secondary); font-size: var(--text-sm); }
    .fl__chips { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--space-1-5, 6px); }
    .fl__item { display: flex; gap: var(--space-1); }
    .fl__item .fl__chip { flex: 1; min-width: 0; }
    .fl__verb { display: inline-flex; align-items: center; gap: var(--space-1); color: var(--color-accent-text); font-size: var(--text-xs); font-weight: var(--font-weight-bold); white-space: nowrap; }
    .fl__card { flex: none; width: var(--control-h); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-text-secondary); cursor: pointer; }
    .fl__call { width: auto; display: inline-flex; align-items: center; gap: var(--space-1); padding: 0 var(--space-2); color: var(--color-accent-text); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
    .fl__call--done { background: var(--color-accent-tint); border-color: var(--color-accent-border); }
    .fl__card:hover { background: var(--color-accent-tint); color: var(--color-accent-text); }
    .fl__card:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .fl__chip { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: var(--space-2); min-height: var(--control-h); padding: var(--space-1-5, 6px) var(--space-3); border: 1px solid var(--color-border); border-left-width: 4px; border-radius: var(--radius-md); background: var(--color-surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .fl__chip:disabled { cursor: default; }
    .fl__chip:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .fl__chip--late { border-left-color: var(--color-danger); }
    .fl__chip--late .fl__time { color: var(--color-danger-text); font-weight: var(--font-weight-bold); }
    .fl__chip--hl { background: var(--color-accent-tint); border-color: var(--color-accent); }
    .fl__who { display: flex; flex-direction: column; min-width: 0; }
    .fl__who small { color: var(--color-text-secondary); font-size: var(--text-xs); }
    .fl__time { font-size: var(--text-sm); white-space: nowrap; }
    .fl__foot { margin: 0; color: var(--color-text-tertiary); font-size: var(--text-sm); }
    @media (max-width: 767px) { .fl__lanes { flex-direction: column; overflow: visible; } .fl__lane, .fl__lane--mine, .fl__lane--compact { flex: none; width: 100%; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParcoursComponent {
  protected readonly store = inject(FlowStore);
  /** Passages anciens (hors goulot) sur les couloirs affichés ; le plafond vient du serveur via la pastille « ancien ». */
  protected readonly staleCount = computed(() => (this.board()?.lanes ?? []).reduce((n, l) => n + (l.stale ?? 0), 0));
  protected readonly staleHours = computed(() => Math.round((this.board()?.stale_minutes ?? 480) / 60));
  private readonly drawer = inject(PatientDrawerService);
  protected readonly calls = inject(CallService);
  /** Numéro tout juste attribué, proposé à l'impression ; null : fermé. */
  protected readonly printed = signal<string | null>(null);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly can = (p: Permission): boolean => this.auth.hasPermission(p);

  protected readonly board = this.store.board;
  protected readonly highlight = signal<string | null>(null);
  protected readonly minutes = minutesText;
  protected readonly mineKeys = computed(() => this.store.mine().map((l) => l.key));
  /** Qui n'agit à aucune station (direction, consultation seule) voit tout d'emblée ; les autres, leurs voies. */
  private readonly prefs = inject(PreferencesService);
  /** Étendue mémorisée sur le compte (« Mes voies » par défaut) : une personne qui surveille tout l'établissement le retrouve à chaque ouverture. */
  protected readonly showAll = linkedSignal(() => this.mineKeys().length === 0 || this.prefs.view('parcours:scope') === 'all');

  protected setScope(all: boolean): void {
    this.showAll.set(all);
    this.prefs.setView('parcours:scope', all ? 'all' : null);
  }
  private readonly expanded = signal<ReadonlySet<string>>(new Set());

  /** Mes voies d'abord, puis le reste dans l'ordre du parcours (quand « Tout l'établissement »). */
  protected readonly shown = computed<FlowLane[]>(() => {
    const lanes = this.board()?.lanes ?? [];
    return this.showAll() ? lanes : lanes.filter((l) => l.mine);
  });

  constructor() {
    this.store.load();
    const timer = setInterval(() => this.store.load(), FLOW_REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Une voie à moi est toujours ouverte ; les autres se déplient au clic. */
  protected isOpen(lane: FlowLane): boolean {
    return lane.mine || this.expanded().has(lane.key);
  }

  protected toggle(lane: FlowLane): void {
    if (lane.mine) return;
    this.expanded.update((s) => {
      const next = new Set(s);
      if (!next.delete(lane.key)) next.add(lane.key);
      return next;
    });
  }

  /** Patient sans numéro (venu sans rendez-vous) : on lui en donne un, puis on propose d'imprimer son ticket. */
  protected async giveTicket(c: FlowChip): Promise<void> {
    if (c.patient_code) this.printed.set(await this.calls.ticket(c.patient_code));
  }

  protected sub(c: FlowChip): string {
    // Un passage ouvert depuis plus de 24 h n'est plus une attente : probablement à clôturer.
    return [c.sex === 'F' ? 'F' : c.sex === 'M' ? 'H' : null, c.age !== null ? `${c.age} ans` : null, c.hint, c.minutes > STALE_MINUTES ? 'ancien' : null].filter(Boolean).join(' · ');
  }

  /** L'écran où agir à cette étape (null : fiche rapide seulement). */
  protected actionOf(lane: FlowLane, c: FlowChip): FlowAction | null {
    return flowAction(lane.key, c, this.can);
  }

  /** Geste principal : l'action de l'étape ; sans action possible, la fiche rapide. */
  protected go(lane: FlowLane, c: FlowChip): void {
    const a = this.actionOf(lane, c);
    if (a) void this.router.navigate(a.commands, { queryParams: a.queryParams });
    else this.open(c);
  }

  protected open(c: FlowChip): void {
    if (c.patient_code) this.drawer.open(c.patient_code, c.name);
  }
}
