import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MaternityService } from '../data/maternity.service';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface CheckForm {
  bp: string;
  temp: string;
  feeding: string;
  bleeding: string;
  uterus: string;
  color: string;
}

/** Surveillance post-partum : relevés horodatés (mère et enfant), plan de soins et prochaine échéance calculés par le serveur, alerte, préparation de la sortie. */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-post-partum',
  template: `
    @if (file(); as f) {
      @if (!f.postpartum || !f.birth) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>La surveillance post-partum commence après l'accouchement.</div>
      } @else {
        @let p = f.postpartum;
        <section class="bl-stack" aria-label="Surveillance post-partum">
          <h1 class="bl-h2">Surveillance post-partum</h1>
          @if (p.alert) { <div class="bl-note mat-note--danger" role="alert"><mc-icon name="warning" aria-hidden="true"></mc-icon>{{ p.alert }}</div> }
          <div class="panel panel--flush" role="table" aria-label="Relevés">
            <div class="mat-post mat-post--head" role="row"><span>Heure</span><span>Mère · TA</span><span>Saignements</span><span>Utérus</span><span>Enfant · T°</span><span>Allaitement</span><span>Couleur</span></div>
            @for (r of p.rows; track $index) {
              <div class="mat-post" role="row"><strong>{{ r.time }}</strong><span>{{ r.mother_bp }}</span><span [class.ac-late]="r.bleeding_alert">{{ r.bleeding }}</span><span [class.ac-late]="r.uterus_alert">{{ r.uterus }}</span><span>{{ r.baby_temp }}</span><span>{{ r.feeding }}</span><span>{{ r.baby_color }}</span></div>
            } @empty { <p class="bl-empty adm-muted">Aucun relevé.</p> }
          </div>
          <div class="bl-note" [class.bl-note--warn]="p.overdue" role="status"><mc-icon name="schedule" aria-hidden="true"></mc-icon>{{ p.plan }} Prochaine surveillance : {{ p.next_due }}{{ p.overdue ? ' (en retard)' : '' }}.</div>

          @if (state.canEdit()) {
            <form class="panel bl-stack" aria-label="Nouveau relevé" (submit)="$event.preventDefault(); add()">
              <strong>Nouveau relevé (horodaté)</strong>
              <div class="mat-exam-form">
                <label class="adm-field"><span>TA de la mère (ex. 12/8)</span><input class="adm-input" [value]="form().bp" (input)="edit({ bp: $any($event.target).value })" /></label>
                <label class="adm-field"><span>T° de l'enfant (°C)</span><input class="adm-input" inputmode="decimal" [value]="form().temp" (input)="edit({ temp: $any($event.target).value })" /></label>
                <label class="adm-field"><span>Allaitement</span><input class="adm-input" placeholder="Ex. Tétée 10 min" [value]="form().feeding" (input)="edit({ feeding: $any($event.target).value })" /></label>
              </div>
              <div class="hp-field"><span>Saignements</span><div class="chips">@for (o of state.options()?.bleeding; track o) { <button type="button" class="chip chip--sm" [class.chip--on]="form().bleeding === o" (click)="edit({ bleeding: o })">{{ o }}</button> }</div></div>
              <div class="hp-field"><span>Utérus</span><div class="chips">@for (o of state.options()?.uterus; track o) { <button type="button" class="chip chip--sm" [class.chip--on]="form().uterus === o" (click)="edit({ uterus: o })">{{ o }}</button> }</div></div>
              <div class="hp-field"><span>Couleur de l'enfant</span><div class="chips">@for (o of state.options()?.baby_colors; track o) { <button type="button" class="chip chip--sm" [class.chip--on]="form().color === o" (click)="edit({ color: o })">{{ o }}</button> }</div></div>
              <button type="submit" class="btn btn--outline btn--lg" [class.btn--off]="!ok()" [disabled]="!ok() || state.busy()">Ajouter le relevé</button>
            </form>
          }
          <div class="bl-row-end">
            @if (p.discharge_planned) { <span class="bl-note bl-note--ok"><mc-icon name="event_available" aria-hidden="true"></mc-icon>Sortie prévue le {{ p.discharge_planned }} : compte rendu, carnet de l'enfant et rendez-vous de contrôle J8.</span> }
            @if (state.canValidate()) { <button type="button" class="btn btn--primary btn--lg" [disabled]="state.busy()" (click)="discharge()">Préparer la sortie mère et enfant</button> }
          </div>
        </section>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostPartumComponent {
  protected readonly state = inject(DossierState);
  private readonly api = inject(MaternityService);

  protected readonly file = this.state.file;
  protected readonly form = signal<CheckForm>({ bp: '', temp: '', feeding: '', bleeding: 'Modérés', uterus: 'Bien rétracté', color: 'Rose' });
  protected readonly ok = computed(() => /^\d{1,3}\/\d{1,3}$/.test(this.form().bp.trim()) && !Number.isNaN(Number(this.form().temp.replace(',', '.'))) && this.form().temp.trim() !== '');

  protected edit(patch: Partial<CheckForm>): void {
    this.form.update((f) => ({ ...f, ...patch }));
  }

  protected add(): void {
    const birth = this.file()?.birth;
    if (!birth || !this.ok()) return;
    const f = this.form();
    this.state.run(
      () => this.api.addCheck(birth.id, { mother_bp: f.bp.trim(), bleeding: f.bleeding, uterus: f.uterus, baby_temp: Number(f.temp.replace(',', '.')), feeding: f.feeding.trim() || null, baby_color: f.color }),
      'Relevé enregistré.',
      () => this.form.update((x) => ({ ...x, bp: '', temp: '', feeding: '' })),
    );
  }

  protected discharge(): void {
    const birth = this.file()?.birth;
    if (birth) this.state.run(() => this.api.discharge(birth.id), 'Sortie préparée.');
  }
}
