import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { Planning, ShiftCode } from '../data/hr.model';
import { HrService, currentMonth, shiftMonth } from '../data/hr.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Ordre du clic : vide → C → G → V → A → vide. */
const CYCLE: ShiftCode[] = ['', 'C', 'G', 'V', 'A'];

/** Planning mensuel. Les conflits (gardes de suite, garde puis consultation, habilitation expirée, jour sans garde) sont calculés par le serveur, qui refuse aussi la publication tant qu'il en reste. */
@Component({
  imports: [IconComponent],
  selector: 'app-hr-plannings',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div>
          <span class="page__eyebrow">Cliquez une case pour changer : vide → C → G → V → A</span>
          <h1 class="page__title hr-month">
            <button type="button" class="icon-btn" aria-label="Mois précédent" (click)="go(-1)"><mc-icon name="chevron_left" aria-hidden="true"></mc-icon></button>
            {{ plan()?.label ?? '…' }}
            <button type="button" class="icon-btn" aria-label="Mois suivant" (click)="go(1)"><mc-icon name="chevron_right" aria-hidden="true"></mc-icon></button>
          </h1>
        </div>
        <div class="hr-pub">
          @if (plan(); as p) {
            <span class="hr-pub__label" [class.hr-pub__label--on]="!!p.published">{{ p.published ? 'Publié le ' + p.published.at + ' par ' + p.published.by : 'Non publié' }}</span>
          }
          @if (canPublish()) {
            <button type="button" class="btn btn--primary" [class.btn--off]="!publishable()" [disabled]="!publishable() || busy()" (click)="publish()">Publier le planning</button>
          }
        </div>
      </div>

      @if (plan(); as p) {
        <div class="hr-legend">
          @for (c of p.codes; track c.code) { <span class="hr-legend__item"><span class="hr-code" [class]="'hr-code hr-code--' + c.code">{{ c.code }}</span>{{ c.label }}</span> }
        </div>
        @if (p.conflicts.length) {
          <section class="hr-conflicts" role="alert">
            <strong><mc-icon name="error" aria-hidden="true"></mc-icon>{{ p.conflicts.length }} conflit(s) à résoudre avant de publier</strong>
            @for (c of p.conflicts; track c) { <span>{{ c }}</span> }
          </section>
        }
        <section class="panel panel--flush hr-scroll" aria-label="Planning du mois">
          <div class="hr-grid" [style.grid-template-columns]="'180px repeat(' + p.days.length + ', 32px)'">
            <span class="hr-grid__corner">Personne</span>
            @for (d of p.days; track d.day) { <span class="hr-grid__day" [class.hr-grid__day--we]="d.weekend">{{ d.label }}</span> }
            @for (s of p.staff; track s.id) {
              <span class="hr-grid__name" [title]="s.name">{{ s.name }}</span>
              @for (c of s.cells; track $index) {
                <button type="button" class="hr-cell-btn" [class]="'hr-cell-btn hr-code--' + (c.code || 'none')" [class.hr-cell-btn--conflict]="c.conflict"
                  [disabled]="!canEdit() || p.days[$index].past" [attr.aria-label]="s.name + ', ' + p.days[$index].day + ' : ' + (c.code || 'libre')" (click)="cycle(s.id, p.days[$index].day, c.code)">{{ c.code }}</button>
              }
            }
          </div>
        </section>
        <small class="adm-muted">Les jours passés ne se modifient plus. Une case cerclée de rouge est concernée par un conflit.</small>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanningsComponent {
  private readonly api = inject(HrService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly month = signal(currentMonth());
  protected readonly plan = signal<Planning | null>(null);
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.RhModifier));
  protected readonly canPublish = computed(() => this.auth.hasPermission(Permission.RhValider));
  protected readonly publishable = computed(() => !!this.plan() && this.plan()!.conflicts.length === 0 && !this.plan()!.published);

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.planning(this.month()).subscribe({ next: (p) => this.plan.set(p), error: (e) => this.toast.error(errorText(e)) });
  }

  protected go(delta: number): void {
    this.month.set(shiftMonth(this.month(), delta));
    this.plan.set(null);
    this.load();
  }

  protected cycle(staffId: number, day: string, code: ShiftCode): void {
    if (this.busy()) return;
    const next = CYCLE[(CYCLE.indexOf(code) + 1) % CYCLE.length];
    this.busy.set(true);
    this.api.setShift(staffId, day, next).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.plan.set(p);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected publish(): void {
    if (!this.publishable() || this.busy()) return;
    this.busy.set(true);
    this.api.publish(this.month()).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.plan.set(p);
        this.toast.success(`Planning de ${p.label.toLowerCase()} publié.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
        this.load();
      },
    });
  }
}
