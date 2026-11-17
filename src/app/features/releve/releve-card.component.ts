import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Permission } from '../../core/models/auth/permission.enum';
import { durationText } from '../../core/utils/time.util';
import { patientViews } from '../../shared/patient-views/patient-views';
import { PatientLinkDirective } from '../../shared/patient-drawer/patient-link.directive';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { HandoverCard } from './releve.model';
import { agoText, careWhen, whenText } from './releve.util';

/**
 * Une carte de la relève : un patient (séjour ou passage d'urgences), ses drapeaux d'attention et, déplié, ce qui a changé par famille.
 * Le serveur décide de tout (quoi, drapeaux, relevé) ; la carte ne calcule rien d'autre que l'écriture des heures. Une famille que la personne
 * n'a pas le droit de lire n'existe pas dans la carte : rien à masquer ici.
 */
@Component({
  selector: 'app-releve-card',
  imports: [RouterLink, IconComponent, PatientLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let c = card();
    <article class="rc" [class.rc--red]="c.attention === 'red'" [class.rc--amber]="c.attention === 'amber'" [class.rc--done]="c.reviewed" [attr.aria-label]="c.name">
      <header class="rc__head">
        <span class="rc__place mono" [attr.title]="c.place.service ?? ''">{{ c.place.label }}</span>
        <div class="rc__who">
          <strong>@if (c.code) { <span [mcPatient]="c.code">{{ c.name }}</span> } @else { {{ c.name }} }</strong>
          <small>{{ identity() }}</small>
        </div>
        <button type="button" class="rc__open" [attr.aria-expanded]="open()" [attr.aria-label]="(open() ? 'Replier ' : 'Déplier ') + c.name" (click)="toggled.emit()"><mc-icon [name]="open() ? 'expand_less' : 'expand_more'" aria-hidden="true"></mc-icon></button>
        <button type="button" class="btn btn--sm" [class.btn--secondary]="!c.reviewed" [attr.aria-pressed]="c.reviewed" (click)="reviewed.emit(!c.reviewed)">
          <mc-icon [name]="c.reviewed ? 'check_circle' : 'check'" aria-hidden="true"></mc-icon>{{ c.reviewed ? 'Relevé' : 'Relever' }}
        </button>
      </header>

      @if (c.allergies?.length) {
        <p class="rc__allergies"><mc-icon name="warning" aria-hidden="true"></mc-icon><strong>Allergie</strong>
          @for (a of c.allergies; track a.substance) { <span class="status" [class.status--danger]="a.new" [class.status--warning]="!a.new">{{ a.substance }}@if (a.new) { · nouvelle }</span> }</p>
      }
      @if (c.flags.length) {
        <ul class="rc__flags" aria-label="Ce qui a changé">
          @for (f of c.flags; track f.key) { <li><span class="status" [class.status--danger]="f.tone === 'red'" [class.status--warning]="f.tone === 'amber'" [class.status--info]="f.tone === 'info'">{{ f.label }}</span></li> }
        </ul>
      } @else {
        <p class="rc__quiet">Rien de nouveau depuis le début de la fenêtre.</p>
      }

      @if (open()) {
        <div class="rc__body">
          @if (c.er; as e) {
            <section class="rc__sec"><h4>Urgences</h4>
              <p>@if (e.level) { Niveau {{ e.level }} · {{ e.level_label }} } @else { Pas encore trié }
                · {{ e.status }} · arrivé à {{ e.arrived }} (attend depuis <strong [class.rc__bad]="e.overdue">{{ dur(e.elapsed) }}</strong>)@if (c.motif) { · {{ c.motif }} }</p>
            </section>
          }
          @if (c.soins; as s) {
            @if (s.overdue.total || s.missed.total || s.postponed.total || s.next.total || s.orders.total) {
              <section class="rc__sec"><h4>Soins</h4>
                <ul>
                  @for (t of s.overdue.items; track $index) { <li><strong class="rc__bad">En retard {{ dur(t.late_minutes ?? 0) }}</strong> · {{ careAt(t) }} · {{ t.acte }}</li> }
                  @if (s.overdue.total > s.overdue.items.length) { <li class="rc__more">+ {{ s.overdue.total - s.overdue.items.length }} autres en retard</li> }
                  @for (t of s.missed.items; track $index) { <li><strong>Non fait</strong> {{ careAt(t) }} · {{ t.acte }}@if (t.reason) { · {{ t.reason }} }@if (t.by) { ({{ t.by }}) }</li> }
                  @for (t of s.postponed.items; track $index) { <li><strong>Reporté</strong> {{ careAt(t) }} · {{ t.acte }}@if (t.to) { → {{ t.to }} }@if (t.reason) { · {{ t.reason }} }</li> }
                  @for (o of s.orders.items; track $index) { <li><strong>{{ o.stopped ? 'Soin arrêté' : 'Nouveau soin' }}</strong> · {{ o.type }} · {{ o.detail }}</li> }
                  @for (t of s.next.items; track $index) { <li class="rc__next">À venir {{ careAt(t) }} · {{ t.acte }}</li> }
                </ul>
              </section>
            }
          }
          @if (c.constantes; as v) {
            <section class="rc__sec"><h4>Constantes</h4>
              @if (v.latest; as l) {
                <p class="rc__vitals">@for (i of l.items; track i.label) { <span [class.rc__bad]="i.flag"><small>{{ i.label }}</small> <strong class="mono">{{ i.text }}</strong></span> }</p>
                <p class="rc__meta">Dernier relevé {{ when(l.at) }}@if (l.by) { par {{ l.by }} } · {{ v.count }} relevé{{ v.count > 1 ? 's' : '' }} dans la fenêtre@if (v.abnormal) { dont {{ v.abnormal }} hors norme }</p>
              } @else if (v.last_at) {
                <p class="rc__meta" [class.rc__bad]="v.stale">Aucun relevé dans la fenêtre · dernier {{ ago(v.last_at) }}</p>
              } @else {
                <p class="rc__meta" [class.rc__bad]="v.stale">Aucune constante enregistrée pour ce patient.</p>
              }
            </section>
          }
          @if (c.transmissions?.total) {
            <section class="rc__sec"><h4>Transmissions ({{ c.transmissions!.total }})</h4>
              <ul>@for (n of c.transmissions!.items; track $index) { <li><strong>{{ n.cible }}</strong> · {{ n.text }} <small class="rc__meta">{{ n.by }}, {{ when(n.at) }}</small></li> }
                @if (c.transmissions!.total > c.transmissions!.items.length) { <li class="rc__more">+ {{ c.transmissions!.total - c.transmissions!.items.length }} plus anciennes : voir l’onglet Transmissions</li> }</ul>
            </section>
          }
          @if (c.resultats; as r) {
            @if (r.labs.length || r.imaging.length || r.critical.length) {
              <section class="rc__sec"><h4>Résultats</h4>
                <ul>
                  @for (k of r.critical; track $index) { <li [class.rc__bad]="!k.acknowledged"><strong>Critique</strong> · {{ k.label }} · {{ k.acknowledged ? 'acquitté' : 'non acquitté' }}</li> }
                  @for (l of r.labs; track l.code) { <li>Analyses validées{{ l.urgent ? ' (urgent)' : '' }} · {{ l.labels.join(', ') }}@if (l.more) { + {{ l.more }} } <small class="rc__meta">{{ when(l.at) }}</small></li> }
                  @for (i of r.imaging; track $index) { <li>Compte rendu d’imagerie validé · {{ i.exam }} <small class="rc__meta">{{ when(i.at) }}</small></li> }
                </ul>
                <p class="rc__meta">Les valeurs et conclusions se lisent dans le dossier.</p>
              </section>
            }
          }
          @if (c.prescriptions; as o) {
            @if (o.new.total || o.changes.length) {
              <section class="rc__sec"><h4>Traitement</h4>
                <ul>
                  @if (o.new.total) { <li><strong>Ordonnance validée</strong> · {{ o.new.items.join(', ') }}@if (o.new.total > o.new.items.length) { + {{ o.new.total - o.new.items.length }} }</li> }
                  @for (e of o.changes; track $index) { <li>{{ e.text }} <small class="rc__meta">{{ e.by }}, {{ when(e.at) }}</small></li> }
                </ul>
              </section>
            }
          }
          @if (c.mouvements; as m) {
            @if (m.admitted || m.moves.length || m.discharge_due) {
              <section class="rc__sec"><h4>Séjour</h4>
                <ul>
                  @if (m.admitted) { <li>Admis {{ when(m.admitted.at) }}@if (c.motif) { · {{ c.motif }} }</li> }
                  @for (v of m.moves; track $index) { <li>Changement de lit {{ v.from }} → {{ v.to }}@if (v.reason) { · {{ v.reason }} } <small class="rc__meta">{{ when(v.at) }}</small></li> }
                  @if (m.discharge_due) { <li><strong>Sortie prévue</strong> · @if (m.missing_steps) { {{ m.missing_steps }} étape{{ m.missing_steps > 1 ? 's' : '' }} à finir } @else { prête }</li> }
                </ul>
              </section>
            }
          }
          @if (links().length) {
            <nav class="rc__links" aria-label="Ouvrir">
              @for (l of links(); track l.label) { <a class="btn btn--secondary btn--sm" [routerLink]="l.commands" [queryParams]="l.query">{{ l.label }}</a> }
            </nav>
          }
        </div>
      }
    </article>
  `,
  styles: `
    :host { display: block; }
    .rc { padding: var(--space-3) var(--space-4); border: 1px solid var(--color-border); border-left: 4px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
    .rc--red { border-left-color: var(--color-danger); }
    .rc--amber { border-left-color: var(--color-warning); }
    .rc--done { background: var(--color-surface-2); }
    .rc--done .rc__who { opacity: .8; }
    .rc__head { display: flex; align-items: center; gap: var(--space-3); }
    .rc__place { flex: none; min-width: 48px; padding: var(--space-1) var(--space-2); border-radius: var(--radius-sm); background: var(--color-sunken); font-size: var(--text-sm); font-weight: var(--font-weight-bold); text-align: center; }
    .rc__who { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .rc__who small { color: var(--color-text-secondary); font-size: var(--text-xs); }
    .rc__open { flex: none; width: var(--control-h); height: var(--control-h); border: 0; border-radius: var(--radius-md); background: none; color: var(--color-text-secondary); cursor: pointer; }
    .rc__open:hover { background: var(--color-sunken); }
    .rc__open:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .rc__allergies, .rc__flags, .rc__quiet { margin: var(--space-2) 0 0; }
    .rc__allergies { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-2); font-size: var(--text-sm); color: var(--color-danger-text); }
    .rc__flags { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: var(--space-1); }
    .rc__quiet { color: var(--color-text-tertiary); font-size: var(--text-sm); }
    .rc__body { margin-top: var(--space-3); padding-top: var(--space-3); border-top: 1px solid var(--color-border); display: grid; gap: var(--space-3); }
    .rc__sec h4 { margin: 0 0 var(--space-1); color: var(--color-text-secondary); font-size: var(--text-xs); font-weight: var(--font-weight-bold); letter-spacing: .04em; text-transform: uppercase; }
    .rc__sec p { margin: 0; font-size: var(--text-sm); }
    .rc__sec ul { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--space-1); font-size: var(--text-sm); }
    .rc__vitals { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-4); }
    .rc__vitals small { margin-right: var(--space-1); color: var(--color-text-secondary); }
    .rc__meta { color: var(--color-text-tertiary); font-size: var(--text-xs); }
    .rc__more { color: var(--color-text-secondary); }
    .rc__next { color: var(--color-text-secondary); }
    .rc__bad { color: var(--color-danger-text); font-weight: var(--font-weight-semibold); }
    .rc__links { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    @media (max-width: 767px) { .rc { padding: var(--space-3); } .rc__head { flex-wrap: wrap; } .rc__who { flex-basis: calc(100% - 140px); } }
    @media print { :host, :host * { visibility: visible; } .rc { break-inside: avoid; } .rc__open, .btn { display: none; } }
  `,
})
export class ReleveCardComponent {
  readonly card = input.required<HandoverCard>();
  readonly open = input(false);
  /** Jour du serveur (AAAA-MM-JJ) : sert à écrire « hier 04:00 ». */
  readonly today = input.required<string>();
  readonly toggled = output<void>();
  readonly reviewed = output<boolean>();

  private readonly auth = inject(AuthService);

  protected readonly dur = durationText;
  protected readonly when = (iso: string | null) => whenText(iso);
  protected readonly ago = (iso: string | null) => agoText(iso);
  protected careAt(l: { time: string; day: string }): string {
    return careWhen(l, this.today());
  }

  protected readonly identity = computed(() => {
    const c = this.card();
    const sex = c.sex === 'F' ? 'F' : c.sex === 'M' ? 'H' : null;
    const age = c.age === null || c.age === '' ? null : typeof c.age === 'number' ? `${c.age} ans` : String(c.age);
    return [sex, age, c.er ? null : c.motif, c.day ? `jour ${c.day}` : null, c.doctor].filter(Boolean).join(' · ');
  });

  /** Écrans du dossier ouverts d'un clic : seulement ceux que la personne peut lire (même liste que la barre des vues). */
  protected readonly links = computed(() => {
    const c = this.card();
    const out: { label: string; commands: (string | number)[]; query?: Record<string, string> }[] = [];
    if (c.er) {
      if (this.auth.hasPermission(Permission.UrgencesVoir)) out.push({ label: 'Visite d’urgences', commands: ['/urgences/visite', c.er.visit] });
    }
    if (c.code) {
      for (const v of patientViews(c.code, (p) => this.auth.hasPermission(p))) {
        if (v.key === 'soins') out.push({ label: 'Soins et transmissions', commands: v.commands, query: { onglet: 'transmissions' } });
        else if (v.key === 'medical') out.push({ label: 'Dossier médical', commands: v.commands });
        else if (v.key === 'historique') out.push({ label: 'Historique', commands: v.commands });
      }
    }
    return out;
  });
}
