import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, untracked } from '@angular/core';
import { minutesText } from '../../features/parcours/flow.model';
import { FLOW_REFRESH_MS, FlowStore } from '../../features/parcours/flow.store';
import { CallService } from '../../features/parcours/call.service';
import { NextUpService } from '../../features/parcours/next-up.service';
import { ToastService } from '../../core/services/toast.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/**
 * « Suivant » : bouton de l'en-tête (le prochain patient à mon poste, Alt + S) et barre « Étape terminée » qui propose le suivant.
 * Absent pour qui n'agit à aucun poste. Ne navigue jamais seul et ne prend jamais le focus.
 */
@Component({
  selector: 'app-next-up',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (next.enabled()) {
      <button type="button" class="nx-btn" [disabled]="!next.first()" (click)="open()" [attr.title]="title()" [attr.aria-label]="title()">
        <mc-icon name="arrow_forward" aria-hidden="true"></mc-icon>
        <span class="nx-btn__text">Suivant</span>
        @if (next.queue().length) { <span class="nx-btn__count" aria-hidden="true">{{ next.queue().length }}</span> }
      </button>
      @if (next.first(); as f) {
        @if (f.ticket) {
          <button type="button" class="nx-call" (click)="calls.call(f.station, f)" [attr.aria-label]="'Annoncer le numéro ' + f.ticket" [attr.title]="'Annoncer le numéro ' + f.ticket + ' (' + f.name + ') sur l’écran de la salle d’attente'"><mc-icon name="campaign" aria-hidden="true"></mc-icon></button>
        }
      }

      @if (next.done(); as d) {
        <aside class="nx-bar" role="status" aria-label="Étape terminée">
          <div class="nx-bar__head">
            <mc-icon name="check_circle" aria-hidden="true"></mc-icon>
            <strong>Étape terminée · {{ d.name }}</strong>
            <button type="button" class="nx-bar__close" (click)="next.dismiss()" aria-label="Fermer"><mc-icon name="close" aria-hidden="true"></mc-icon></button>
          </div>
          @if (next.first(); as f) {
            <p class="nx-bar__next">Suivant : <strong>{{ f.name }}</strong>@if (f.ticket) { · N° <span class="mono">{{ f.ticket }}</span>{{ f.called_at ? ' (annoncé ' + f.called_at + ')' : '' }} } · {{ f.station_label }} · <span class="mono" [class.nx-late]="f.late">{{ minutes(f.minutes) }}</span></p>
            <div class="nx-bar__actions">
              <button type="button" class="btn btn--primary" (click)="next.go(f)" [attr.title]="f.action.title">{{ f.action.label }} →</button>
              @if (f.ticket) {
                <button type="button" class="btn btn--secondary" (click)="calls.call(f.station, f)" title="Afficher son numéro sur l’écran de la salle d’attente"><mc-icon name="campaign" aria-hidden="true"></mc-icon>{{ f.called_at ? 'Annoncer à nouveau' : 'Annoncer' }}</button>
              } @else {
                <button type="button" class="btn btn--secondary" (click)="giveTicket(f.patient_code)" title="Patient sans numéro du jour : lui en donner un">Donner un numéro</button>
              }
              <button type="button" class="btn btn--ghost" (click)="next.skip(f)" title="Proposer le patient d’après (rien n’est modifié)">Passer</button>
            </div>
          } @else {
            <p class="nx-bar__next">Personne n’attend à votre poste.</p>
          }
        </aside>
      }
    }
  `,
  styles: `
    :host { display: contents; }
    .nx-btn { display: inline-flex; align-items: center; gap: var(--space-2); height: var(--control-h); padding: 0 var(--space-3); border: 1px solid var(--color-accent); border-radius: var(--radius-md); background: var(--color-accent); color: var(--color-on-accent); font: inherit; font-size: var(--text-sm); font-weight: var(--font-weight-semibold); cursor: pointer; white-space: nowrap; }
    .nx-btn:hover:not(:disabled) { background: var(--color-accent-hover); }
    .nx-btn:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
    .nx-btn:disabled { border-color: var(--color-border); background: var(--color-surface); color: var(--color-text-tertiary); cursor: default; }
    .nx-btn__count { min-width: 20px; padding: 0 var(--space-1); border-radius: var(--radius-full); background: var(--color-on-accent); color: var(--color-accent); font-size: var(--text-xs); font-weight: var(--font-weight-bold); text-align: center; }
    .nx-call { flex: none; width: var(--control-h); height: var(--control-h); display: grid; place-items: center; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-accent-text); cursor: pointer; }
    .nx-call:hover { background: var(--color-accent-tint); }
    .nx-call:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
    .nx-bar__actions { flex-wrap: wrap; }
    .nx-bar { position: fixed; right: var(--space-5); bottom: var(--space-5); z-index: var(--z-popover); width: min(380px, calc(100vw - 2 * var(--space-4))); display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-3) var(--space-4); border: 1px solid var(--color-accent-border); border-left: 4px solid var(--color-accent); border-radius: var(--radius-lg); background: var(--color-surface); box-shadow: var(--shadow-lg); }
    .nx-bar__head { display: flex; align-items: center; gap: var(--space-2); }
    .nx-bar__head mc-icon { color: var(--color-accent); }
    .nx-bar__head strong { flex: 1; min-width: 0; overflow-wrap: anywhere; }
    .nx-bar__close { flex: none; width: var(--control-h); height: var(--control-h); display: grid; place-items: center; border: 0; border-radius: var(--radius-md); background: none; color: var(--color-text-secondary); cursor: pointer; }
    .nx-bar__close mc-icon { color: inherit; }
    .nx-bar__close:focus-visible { outline: 2px solid var(--color-accent); }
    .nx-bar__next { margin: 0; color: var(--color-text-secondary); font-size: var(--text-sm); }
    .nx-bar__next strong { color: var(--color-text-primary); }
    .nx-bar__actions { display: flex; gap: var(--space-2); }
    .nx-late { color: var(--color-danger-text); font-weight: var(--font-weight-bold); }
    @media (max-width: 767px) {
      /* En-tête d'un téléphone : icône seule de 44 px, le nombre en pastille de coin (sinon l'en-tête déborde de la page). */
      .nx-btn { position: relative; flex: none; width: var(--control-h); padding: 0; justify-content: center; }
      .nx-btn__text { display: none; }
      .nx-call { display: none; } /* l'en-tête d'un téléphone n'a pas la place : l'appel reste dans la carte et sur le Parcours */
      .nx-btn__count { position: absolute; top: -6px; right: -6px; border: 1px solid var(--color-accent); }
      .nx-bar { left: var(--space-4); right: var(--space-4); bottom: 88px; width: auto; }
    }
  `,
})
export class NextUpComponent {
  protected readonly next = inject(NextUpService);
  protected readonly calls = inject(CallService);
  private readonly store = inject(FlowStore);
  private readonly toast = inject(ToastService);
  protected readonly minutes = minutesText;

  constructor() {
    // Le parcours se lit dès que la personne peut y entrer, puis toutes les 30 s tant que l'écran est visible et qu'elle a un poste.
    effect(() => {
      if (this.store.canEnter()) untracked(() => this.store.load());
    });
    const timer = setInterval(() => {
      if (this.next.enabled() && document.visibilityState === 'visible') this.store.load();
    }, FLOW_REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Ouvre le prochain patient (bouton de l'en-tête, Alt + S). */
  open(): void {
    const first = this.next.first();
    if (first) this.next.go(first);
  }

  /** Patient sans numéro : on lui en donne un (le numéro s'affiche ensuite dans la carte, prêt à être appelé). */
  protected async giveTicket(code: string | null): Promise<void> {
    if (!code) return;
    const n = await this.calls.ticket(code);
    if (n) this.toast.success(`Numéro ${n} attribué : remettez-le au patient.`);
  }

  protected title(): string {
    const f = this.next.first();
    return f ? `Suivant : ${f.name} · ${f.station_label} · ${minutesText(f.minutes)} (Alt + S)` : 'Personne n’attend à votre poste';
  }
}
