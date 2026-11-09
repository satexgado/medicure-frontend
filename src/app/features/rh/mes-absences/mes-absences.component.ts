import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { AbsenceStatus, MyAbsence } from '../data/hr.model';
import { HrService } from '../data/hr.service';

const TONE: Record<AbsenceStatus, string> = { 'En attente': 'warning', Validée: 'success', Refusée: 'offline' };

/** Libre-service : le membre du personnel demande SES absences et voit la décision. La fiche vient du compte connecté, jamais d'un choix à l'écran. */
@Component({
  selector: 'app-hr-mes-absences',
  template: `
    <div class="page">
      <div class="page__head"><div><span class="page__eyebrow">La RH valide votre demande et vous en êtes prévenu(e)</span><h1 class="page__title">Mes absences</h1></div></div>
      <section class="panel bl-stack" aria-label="Nouvelle demande">
        <strong>Nouvelle demande</strong>
        <span class="chips">@for (t of types(); track t) { <button type="button" class="chip chip--sm" [class.chip--on]="type() === t" (click)="type.set(t)">{{ t }}</button> }</span>
        <span class="hr-dates">
          <label class="adm-field"><span>Du</span><input class="adm-input" type="date" [value]="from()" (input)="from.set($any($event.target).value)" /></label>
          <label class="adm-field"><span>Au</span><input class="adm-input" type="date" [value]="to()" (input)="to.set($any($event.target).value)" /></label>
        </span>
        <button type="button" class="btn btn--primary" [class.btn--off]="!valid()" [disabled]="!valid() || busy()" (click)="send()">Envoyer la demande</button>
      </section>
      <section class="bl-stack" aria-label="Mes demandes">
        @for (a of rows(); track a.id) {
          <article class="panel hr-abs hr-abs--mine">
            <span class="hr-cell"><strong>{{ a.type }}</strong><small class="adm-muted">demandé le {{ a.asked }}</small></span>
            <strong class="hr-abs__when">{{ a.when }}</strong>
            <span class="hr-abs__act"><span class="status" [class]="'status status--' + tone[a.status]">{{ a.status }}</span></span>
          </article>
        } @empty { <p class="bl-empty adm-muted">Aucune demande.</p> }
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesAbsencesComponent {
  private readonly api = inject(HrService);
  private readonly toast = inject(ToastService);

  protected readonly tone = TONE;
  protected readonly types = signal<string[]>([]);
  protected readonly rows = signal<MyAbsence[]>([]);
  protected readonly type = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');
  protected readonly busy = signal(false);
  protected readonly valid = computed(() => !!this.type() && !!this.from() && !!this.to() && this.to() >= this.from());

  constructor() {
    this.api.myAbsenceTypes().subscribe({ next: (t) => { this.types.set(t); this.type.set(t[0] ?? ''); }, error: (e) => this.toast.error(errorText(e)) });
    this.api.myAbsences().subscribe({ next: (r) => this.rows.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected send(): void {
    if (!this.valid() || this.busy()) return;
    this.busy.set(true);
    this.api.requestMine(this.type(), this.from(), this.to()).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.rows.set(r);
        this.from.set('');
        this.to.set('');
        this.toast.success('Demande envoyée à la RH.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
