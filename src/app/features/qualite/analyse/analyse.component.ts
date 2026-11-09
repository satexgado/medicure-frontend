import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { Observable } from 'rxjs';
import { GRAVITY_TONE, IncidentStatus, IncidentView, QualityOptions, STATUS_ICON } from '../data/quality.model';
import { QualityService } from '../data/quality.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Analyse d'un incident : description, causes, actions correctives avec avancement, statut. La clôture exige toutes les actions à 100 % et le droit de validation. */
@Component({
  selector: 'app-qlt-analyse',
  imports: [IconComponent, RouterLink],
  template: `
    <div class="page page--wide">
      <a class="bl-back" routerLink="/qualite/suivi"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Suivi</a>
      @if (inc(); as i) {
        <div class="qlt-two">
          <section class="bl-stack" aria-label="Analyse">
            <div class="panel bl-stack">
              <div class="qlt-card__top"><strong class="bl-h2">{{ i.title }}</strong><span class="qlt-grav" [style.background]="tone[i.gravity].bg" [style.color]="tone[i.gravity].fg">{{ i.gravity }}</span></div>
              <span class="adm-muted">{{ i.code }} · déclaré le {{ i.declared }} · {{ i.type }} · {{ i.service }} · {{ i.by }}</span>
              <span class="qlt-text">{{ i.description }}</span>
            </div>
            <label class="adm-field"><span>Analyse des causes</span>
              <textarea class="adm-input" rows="4" [value]="cause()" [disabled]="!editable()" (input)="cause.set($any($event.target).value)"></textarea></label>
            @if (editable()) { <div class="bl-row-end"><button type="button" class="btn btn--outline" [disabled]="busy()" (click)="saveCause()">Enregistrer l'analyse</button></div> }

            <strong class="bl-h2">Actions correctives</strong>
            @for (a of i.actions; track a.id) {
              <div class="panel qlt-action">
                <span class="qlt-action__label"><strong>{{ a.label }}</strong><small class="adm-muted">{{ a.owner }}</small></span>
                <span [class.ac-late]="a.due_late">{{ a.due }}</span>
                <span class="qlt-progress" role="progressbar" [attr.aria-valuenow]="a.progress" aria-valuemin="0" aria-valuemax="100" [attr.aria-label]="'Avancement de ' + a.label"><span class="qlt-progress__bar" [class.qlt-progress__bar--done]="a.progress === 100" [style.width.%]="a.progress"></span></span>
                <button type="button" class="btn btn--outline" [disabled]="!editable() || busy()" [attr.aria-label]="'Faire avancer ' + a.label" (click)="step(a.id, a.progress)">{{ a.progress }} %</button>
              </div>
            } @empty { <p class="adm-muted">Aucune action corrective.</p> }
            @if (canAdd()) {
              <form class="qlt-new" (submit)="$event.preventDefault(); add()">
                <input class="adm-input" placeholder="Nouvelle action" aria-label="Nouvelle action" [value]="label()" (input)="label.set($any($event.target).value)" />
                <select class="adm-input" aria-label="Responsable" (change)="owner.set($any($event.target).value)">
                  <option value="" [selected]="!owner()">Responsable…</option>
                  @for (o of owners(); track o.id) { <option [value]="o.id" [selected]="owner() === '' + o.id">{{ o.name }}</option> }
                </select>
                <input class="adm-input" type="date" aria-label="Échéance" [value]="due()" (change)="due.set($any($event.target).value)" />
                <button type="submit" class="btn btn--primary" [disabled]="label().trim().length < 3 || busy()">Ajouter</button>
              </form>
            }
          </section>

          <section class="panel bl-stack" aria-label="Statut">
            <strong class="bl-h2">Statut</strong>
            @for (s of statuses(); track s) {
              <button type="button" class="bl-check" [class.bl-check--on]="i.status === s" [attr.aria-pressed]="i.status === s" [disabled]="!canSet(s) || busy()" (click)="setStatus(s)">
                <mc-icon [name]="icon[s]" class="bl-check__icon" aria-hidden="true"></mc-icon><span class="bl-check__txt"><strong>{{ s }}</strong></span></button>
            }
            <small class="adm-muted">La clôture exige que toutes les actions soient à 100 %{{ i.closed ? '. Clôturé par ' + i.closed.by + ' le ' + i.closed.at + '.' : '.' }}</small>
          </section>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalyseComponent {
  /** Identifiant de l'incident (paramètre de route). */
  readonly id = input.required<string>();

  private readonly api = inject(QualityService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly tone = GRAVITY_TONE;
  protected readonly icon = STATUS_ICON;
  protected readonly inc = signal<IncidentView | null>(null);
  protected readonly options = signal<QualityOptions | null>(null);
  protected readonly cause = signal('');
  protected readonly label = signal('');
  protected readonly owner = signal('');
  protected readonly owners = signal<{ id: number; name: string }[]>([]);
  protected readonly due = signal('');
  protected readonly busy = signal(false);
  protected readonly statuses = computed<IncidentStatus[]>(() => this.options()?.statuses ?? []);
  protected readonly editable = computed(() => this.auth.hasPermission(Permission.QualiteModifier) && this.inc()?.status !== 'Clôturé');
  protected readonly canAdd = computed(() => this.auth.hasPermission(Permission.QualiteCreer) && this.inc()?.status !== 'Clôturé');

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    this.api.owners().subscribe({ next: (o) => this.owners.set(o), error: () => undefined });
    effect(() => {
      this.api.incident(Number(this.id())).subscribe({
        next: (i) => {
          this.inc.set(i);
          this.cause.set(i.cause);
        },
        error: () => void this.router.navigate(['/qualite/suivi']),
      });
    });
  }

  /** Un changement de statut exige « modifier » ; clôturer ou rouvrir exige aussi « valider » (le serveur tranche, l'interface ne fait que masquer). */
  protected canSet(s: IncidentStatus): boolean {
    const cur = this.inc()?.status;
    if (!this.auth.hasPermission(Permission.QualiteModifier) || s === cur) return false;
    return s === 'Clôturé' || cur === 'Clôturé' ? this.auth.hasPermission(Permission.QualiteValider) : true;
  }

  private run(call: Observable<IncidentView>, success: string | null, done?: () => void): void {
    this.busy.set(true);
    call.subscribe({
      next: (i) => {
        this.busy.set(false);
        this.inc.set(i);
        if (success) this.toast.success(success);
        done?.();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected saveCause(): void {
    this.run(this.api.setCause(Number(this.id()), this.cause()), 'Analyse enregistrée.');
  }

  /** Avancement par paliers de 20 %, comme sur la maquette ; à 100 %, le palier suivant repart de 0. */
  protected step(actionId: number, progress: number): void {
    this.run(this.api.setProgress(actionId, progress >= 100 ? 0 : Math.min(100, progress + 20)), null);
  }

  protected add(): void {
    this.run(this.api.addAction(Number(this.id()), this.label().trim(), this.owner() ? Number(this.owner()) : null, this.due() || null), 'Action ajoutée.', () => {
      this.label.set('');
      this.owner.set('');
      this.due.set('');
    });
  }

  protected setStatus(s: IncidentStatus): void {
    this.run(this.api.setStatus(Number(this.id()), s), s === 'Clôturé' ? 'Incident clôturé.' : `Statut : ${s}.`);
  }
}
