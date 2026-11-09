import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { Board, GRAVITY_TONE, IncidentCard, STATUS_ICON } from '../data/quality.model';
import { QualityService } from '../data/quality.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Suivi des incidents : quatre colonnes de statut, la gravité d'un coup d'œil, retard d'analyse signalé pour les incidents graves. */
@Component({
  imports: [IconComponent],
  selector: 'app-qlt-suivi',
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">{{ board()?.open ?? 0 }} incident(s) ouvert(s)</span><h1 class="page__title">Suivi des incidents</h1></div></div>
      @if (board(); as b) {
        <div class="qlt-board">
          @for (c of b.columns; track c.status) {
            <section class="qlt-col" [attr.aria-label]="c.status">
              <div class="qlt-col__head"><span><mc-icon [name]="icon[c.status]" aria-hidden="true"></mc-icon>{{ c.status }}</span><strong>{{ c.items.length }}</strong></div>
              @for (i of c.items; track i.id) {
                <button type="button" class="qlt-card" [style.--qlt-fg]="tone[i.gravity].fg" (click)="open(i)">
                  <span class="qlt-card__top"><small class="adm-muted">{{ i.code }} · {{ i.date }}</small><span class="qlt-grav" [style.background]="tone[i.gravity].bg" [style.color]="tone[i.gravity].fg">{{ i.gravity }}</span></span>
                  <strong>{{ i.title }}</strong><small class="adm-muted">{{ i.type }} · {{ i.service }} · {{ i.by }}</small>
                  @if (i.late_analysis) { <small class="qlt-late">Analyse en retard</small> }
                </button>
              } @empty { <p class="adm-muted qlt-empty">Aucun incident.</p> }
              @if (c.status === 'Clôturé') { <small class="adm-muted">Les {{ b.closed_visible_days }} derniers jours.</small> }
            </section>
          }
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuiviComponent {
  private readonly api = inject(QualityService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly tone = GRAVITY_TONE;
  protected readonly icon = STATUS_ICON;
  protected readonly board = signal<Board | null>(null);

  constructor() {
    this.api.board().subscribe({ next: (b) => this.board.set(b), error: (e) => this.toast.error(errorText(e)) });
  }

  protected open(i: IncidentCard): void {
    void this.router.navigate(['/qualite/incident', i.id]);
  }
}
