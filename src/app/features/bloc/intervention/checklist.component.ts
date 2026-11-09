import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { BlocService } from '../data/bloc.service';
import { SurgeryState } from './surgery-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Check-list de sécurité en trois temps : on coche chaque point (qui, quand), on valide le temps complet, dans l'ordre. */
@Component({
  imports: [IconComponent],
  selector: 'app-bloc-checklist',
  template: `
    @if (s(); as op) {
      <section class="bl-stack" aria-label="Check-list de sécurité">
        @if (op.status === 'Programmée' || op.status === 'Annulée') {
          <div class="bl-note bl-note--warn" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>La check-list s'ouvre quand le patient est préparé.</div>
        }
        <div class="bl-phases" role="tablist" aria-label="Temps de la check-list">
          @for (p of op.checklist.phases; track p.index) {
            <button type="button" role="tab" class="bl-phase" [class.bl-phase--sel]="p.index === shown()" [class.bl-phase--done]="p.state === 'done'" [attr.aria-selected]="p.index === shown()" (click)="pick(p.index)">
              <strong>{{ p.label }}</strong><small>{{ p.state === 'done' ? 'Complet' : p.state === 'current' ? 'En cours' : 'À faire' }}</small>
            </button>
          }
        </div>
        @if (phase(); as ph) {
          @for (i of ph.items; track i.index) {
            <button type="button" class="bl-check" [class.bl-check--on]="i.done" [disabled]="!ticking()" [attr.aria-pressed]="i.done" (click)="tick(ph.index, i.index, !i.done)">
              <mc-icon [name]="i.done ? 'check_box' : 'check_box_outline_blank'" class="bl-check__icon" aria-hidden="true"></mc-icon>
              <span class="bl-check__txt"><strong>{{ i.label }}</strong></span>
              <span class="adm-muted bl-check__who">{{ i.who }}</span>
            </button>
          }
          @if (ph.state === 'current') {
            <button type="button" class="btn btn--primary btn--lg bl-wide" [class.btn--off]="!complete() || !ticking()" [disabled]="!complete() || !ticking()" (click)="validate(ph.index)">
              {{ ph.index < 2 ? 'Valider « ' + ph.label + ' »' : 'Valider la sortie de salle' }}
            </button>
            @if (!complete()) { <span class="adm-muted">Cochez tous les points de ce temps pour le valider.</span> }
          }
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistComponent {
  protected readonly state = inject(SurgeryState);
  private readonly api = inject(BlocService);
  private readonly router = inject(Router);

  protected readonly s = this.state.surgery;
  private readonly picked = signal<number | null>(null);
  /** Temps affiché : celui choisi, sinon le temps en cours (le dernier une fois tout validé). */
  protected readonly shown = computed(() => this.picked() ?? Math.min(this.s()?.checklist.phase ?? 0, 2));
  protected readonly phase = computed(() => this.s()?.checklist.phases[this.shown()] ?? null);
  protected readonly complete = computed(() => !!this.phase()?.items.every((i) => i.done));
  protected readonly ticking = computed(() => this.state.canEdit() && !this.state.busy() && this.phase()?.state === 'current' && ['Patient préparé', 'En salle'].includes(this.s()?.status ?? ''));

  protected pick(index: number): void {
    this.picked.set(index);
  }

  protected tick(phase: number, item: number, done: boolean): void {
    this.state.run((id) => this.api.tick(id, phase, item, done));
  }

  protected validate(phase: number): void {
    this.state.run(
      (id) => this.api.validatePhase(id, phase),
      phase === 2 ? 'Check-list complète. Patient en salle de réveil.' : 'Temps validé.',
      (op) => {
        this.picked.set(null);
        if (phase === 2) void this.router.navigate(['/bloc/intervention', op.id, 'anesthesie']);
      },
    );
  }
}
