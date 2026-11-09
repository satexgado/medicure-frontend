import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { BlocService } from '../data/bloc.service';
import { SurgeryState } from './surgery-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Préparation préopératoire : cinq points à vérifier (qui, quand), puis « Patient préparé » ouvre la check-list. */
@Component({
  imports: [IconComponent],
  selector: 'app-bloc-preparation',
  template: `
    @if (s(); as op) {
      <section class="bl-stack" aria-label="Préparation préopératoire">
        @if (op.anesthesia_consult; as c) {
          <div class="bl-note bl-note--ok" role="status"><mc-icon name="link" aria-hidden="true"></mc-icon>Consultation d'anesthésie du {{ c.date }} liée ({{ c.by }}).</div>
        } @else if (op.anesthesia_type !== 'Locale') {
          <div class="bl-note bl-note--warn" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon>Aucune consultation d'anesthésie récente liée à ce patient.</div>
        }
        <div class="bl-models"><span class="adm-muted">Score ASA</span>
          @for (a of asaOptions(); track a.score) { <button type="button" class="chip chip--sm" [class.chip--on]="op.asa === a.score" [attr.title]="a.label" [disabled]="!asaEditable()" (click)="setAsa(op.asa === a.score ? null : a.score)">{{ a.score }}</button> }
          @if (op.asa) { <small class="adm-muted">{{ asaLabel(op.asa) }}</small> }
        </div>
        @for (p of op.prep; track p.key) {
          <button type="button" class="bl-check" [class.bl-check--on]="p.done" [disabled]="!editable()" [attr.aria-pressed]="p.done" (click)="toggle(p.key, !p.done)">
            <mc-icon [name]="p.done ? 'check_circle' : 'radio_button_unchecked'" class="bl-check__icon" aria-hidden="true"></mc-icon>
            <span class="bl-check__txt"><strong>{{ p.label }}</strong><span class="adm-muted">{{ p.done ? 'Vérifié par ' + p.by + ' à ' + p.at : p.hint }}</span></span>
          </button>
        }
        @if (op.status === 'Programmée') {
          <button type="button" class="btn btn--primary btn--lg bl-wide" [class.btn--off]="!op.prepared || !state.canEdit()" [disabled]="!op.prepared || !state.canEdit() || state.busy()" (click)="prepared()">Patient préparé</button>
          @if (!op.prepared) { <span class="adm-muted">Tous les points doivent être vérifiés avant de déclarer le patient préparé.</span> }
        } @else if (op.status !== 'Annulée') {
          <div class="bl-note bl-note--ok" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Patient préparé : la préparation est verrouillée.</div>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreparationComponent {
  protected readonly state = inject(SurgeryState);
  private readonly api = inject(BlocService);
  private readonly router = inject(Router);

  protected readonly s = this.state.surgery;
  private readonly options = toSignal(this.api.options());
  protected readonly asaOptions = computed(() => this.options()?.asa ?? []);
  protected readonly asaEditable = computed(() => this.state.canEdit() && ['Programmée', 'Patient préparé'].includes(this.s()?.status ?? '') && !this.state.busy());
  protected readonly editable = computed(() => this.state.canEdit() && this.s()?.status === 'Programmée' && !this.state.busy());

  protected asaLabel(score: number): string {
    return this.asaOptions().find((a) => a.score === score)?.label ?? '';
  }

  protected setAsa(asa: number | null): void {
    this.state.run((id) => this.api.setAsa(id, asa));
  }

  protected toggle(key: string, done: boolean): void {
    this.state.run((id) => this.api.prep(id, key, done));
  }

  protected prepared(): void {
    this.state.run((id) => this.api.prepared(id), 'Patient préparé. Check-list de sécurité ouverte.', (op) => void this.router.navigate(['/bloc/intervention', op.id, 'checklist']));
  }
}
