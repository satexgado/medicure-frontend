import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { AbsenceRow, AbsenceStatus, HrOptions } from '../data/hr.model';
import { HrService } from '../data/hr.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const TONE: Record<AbsenceStatus, string> = { 'En attente': 'warning', Validée: 'success', Refusée: 'offline' };

/** Absences et congés. Valider une absence bloque l'agenda du praticien ; le nombre de rendez-vous touchés est celui de l'agenda réel. */
@Component({
  selector: 'app-hr-absences',
  imports: [IconComponent, ConfirmModalComponent],
  template: `
    <div class="page">
      <div class="page__head">
        <div><span class="page__eyebrow">{{ pending() }} demande(s) en attente</span><h1 class="page__title">Absences et congés</h1></div>
        @if (canCreate()) { <button type="button" class="btn btn--primary" (click)="openForm()"><mc-icon name="add" aria-hidden="true"></mc-icon>Enregistrer une absence</button> }
      </div>
      <div class="bl-stack">
        @for (a of rows(); track a.id) {
          <article class="panel hr-abs">
            <span class="hr-cell"><strong>{{ a.who }}</strong><small class="adm-muted">{{ a.type }} · demandé le {{ a.asked }}</small></span>
            <strong class="hr-abs__when">{{ a.when }}</strong>
            <span class="hr-impact" [class.hr-impact--warn]="a.impact > 0">
              <mc-icon [name]="a.impact > 0 ? 'event_busy' : 'event_available'" aria-hidden="true"></mc-icon>
              {{ impact(a) }}
            </span>
            <span class="hr-abs__act">
              @if (a.status === 'En attente') {
                @if (canDecide()) {
                  <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="decide(a, false)">Refuser</button>
                  <button type="button" class="btn btn--primary" [disabled]="busy()" (click)="ask(a)">Valider</button>
                }
              } @else { <span class="status" [class]="'status status--' + tone[a.status]">{{ a.status }}</span> }
            </span>
          </article>
        } @empty { <p class="bl-empty adm-muted">Aucune absence enregistrée.</p> }
        <small class="adm-muted">Une absence validée bloque l'agenda du praticien. Les rendez-vous concernés passent dans la liste « À prévenir » du secrétariat ou sont notifiés par le portail.</small>
      </div>
    </div>

    @if (accepting(); as a) {
      <app-confirm-modal [title]="'Valider l’absence de ' + a.who" confirmLabel="Valider l'absence" [busy]="busy()" (confirmed)="decide(a, true)" (cancelled)="accepting.set(null)">
        <span>{{ a.type }} · {{ a.when }}. {{ impact(a) }}. Les patients concernés seront prévenus.</span>
      </app-confirm-modal>
    }
    @if (form()) {
      <app-confirm-modal title="Enregistrer une absence" confirmLabel="Enregistrer" [busy]="!formValid() || busy()" (confirmed)="save()" (cancelled)="form.set(false)">
        <span class="bl-stack">
          <label class="adm-field"><span>Personne</span>
            <select class="adm-input" [value]="staffId()" (change)="staffId.set(+$any($event.target).value)">
              <option value="0">Choisir…</option>
              @for (s of staff(); track s.id) { <option [value]="s.id">{{ s.name }}</option> }
            </select>
          </label>
          <span class="hp-field"><span>Type</span><span class="chips">@for (t of types(); track t) { <button type="button" class="chip chip--sm" [class.chip--on]="type() === t" (click)="type.set(t)">{{ t }}</button> }</span></span>
          <span class="hr-dates">
            <label class="adm-field"><span>Du</span><input class="adm-input" type="date" [value]="from()" (input)="from.set($any($event.target).value)" /></label>
            <label class="adm-field"><span>Au</span><input class="adm-input" type="date" [value]="to()" (input)="to.set($any($event.target).value)" /></label>
          </span>
        </span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AbsencesComponent {
  private readonly api = inject(HrService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly tone = TONE;
  protected readonly rows = signal<AbsenceRow[]>([]);
  protected readonly options = signal<HrOptions | null>(null);
  protected readonly busy = signal(false);
  protected readonly accepting = signal<AbsenceRow | null>(null);
  protected readonly form = signal(false);
  protected readonly staffId = signal(0);
  protected readonly type = signal('');
  protected readonly from = signal('');
  protected readonly to = signal('');

  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.RhCreer));
  protected readonly canDecide = computed(() => this.auth.hasPermission(Permission.RhValider));
  protected readonly pending = computed(() => this.rows().filter((r) => r.status === 'En attente').length);
  protected readonly staff = computed(() => this.options()?.staff ?? []);
  protected readonly types = computed(() => this.options()?.absence_types ?? []);
  protected readonly formValid = computed(() => this.staffId() > 0 && !!this.type() && !!this.from() && !!this.to() && this.to() >= this.from());

  constructor() {
    this.api.options().subscribe({ next: (o) => this.options.set(o), error: (e) => this.toast.error(errorText(e)) });
    this.load();
  }

  private load(): void {
    this.api.absences().subscribe({ next: (r) => this.rows.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected impact(a: AbsenceRow): string {
    if (!a.has_agenda) return 'Pas d\'agenda de rendez-vous';
    const done = a.status === 'Validée';
    if (a.impact === 0) return 'Aucun rendez-vous touché';
    return `${a.impact} rendez-vous ${done ? 'annulé(s)' : 'à déplacer'}`;
  }

  protected ask(a: AbsenceRow): void {
    this.accepting.set(a);
  }

  protected decide(a: AbsenceRow, accept: boolean): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.api.decide(a.id, accept).subscribe({
      next: (rows) => {
        this.busy.set(false);
        this.accepting.set(null);
        this.rows.set(rows);
        this.toast.success(accept ? `Absence de ${a.who} validée : agenda bloqué.` : `Absence de ${a.who} refusée.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.accepting.set(null);
        this.toast.error(errorText(e));
        this.load();
      },
    });
  }

  protected openForm(): void {
    this.staffId.set(0);
    this.type.set(this.types()[0] ?? '');
    this.from.set('');
    this.to.set('');
    this.form.set(true);
  }

  protected save(): void {
    if (!this.formValid() || this.busy()) return;
    this.busy.set(true);
    this.api.requestAbsence({ staff_id: this.staffId(), type: this.type(), starts_on: this.from(), ends_on: this.to() }).subscribe({
      next: (rows) => {
        this.busy.set(false);
        this.form.set(false);
        this.rows.set(rows);
        this.toast.success('Absence enregistrée, en attente de validation.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
