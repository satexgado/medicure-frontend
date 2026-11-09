import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MaternityService } from '../data/maternity.service';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Suivi obstétrical : terme calculé, consultations prénatales et échographies, facteurs de risque (les allergies du dossier remontent d'elles-mêmes). */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-suivi',
  template: `
    @if (file(); as f) {
      <div class="mat-two mat-two--wide">
        <section class="bl-stack" aria-label="Grossesse">
          <div class="mat-facts">
            @for (k of facts(); track k.k) { <div class="panel mat-fact"><span class="adm-muted">{{ k.k }}</span><strong>{{ k.v }}</strong></div> }
          </div>
          @if (f.follow.next_visit) { <div class="bl-note bl-note--ok" role="status"><mc-icon name="event_available" aria-hidden="true"></mc-icon>Prochaine consultation prénatale à l'agenda : {{ f.follow.next_visit }}.</div> }
          <div class="panel panel--flush" role="table" aria-label="Consultations prénatales et échographies">
            <div class="mat-visit mat-visit--head" role="row"><span>Date</span><span>Terme</span><span>Résultat</span><span>Type</span></div>
            @for (v of f.follow.visits; track v.id) {
              <div class="mat-visit" role="row"><span>{{ v.date }}</span><span>{{ v.term }}</span><span>{{ v.text }}</span><span><span class="img-status" [class.mat-echo]="v.type === 'Échographie'">{{ v.type }}</span></span></div>
            } @empty { <p class="bl-empty adm-muted">Aucune consultation enregistrée.</p> }
          </div>
          @if (state.canEdit() && f.status === 'En cours') {
            <form class="panel bl-stack" aria-label="Ajouter une consultation" (submit)="$event.preventDefault(); addVisit()">
              <strong>Ajouter une consultation</strong>
              <div class="mat-two"><label class="adm-field"><span>Date</span><input class="adm-input" type="date" [value]="visitDate()" (change)="visitDate.set($any($event.target).value)" /></label>
                <div class="hp-field"><span>Type</span><div class="chips">@for (t of state.options()?.visit_types; track t) { <button type="button" class="chip chip--sm" [class.chip--on]="visitType() === t" (click)="visitType.set(t)">{{ t }}</button> }</div></div></div>
              <label class="adm-field"><span>Résultat</span><input class="adm-input" placeholder="Ex. CPN 4 · TA 12/8, présentation céphalique" [value]="visitText()" (input)="visitText.set($any($event.target).value)" /></label>
              <button type="submit" class="btn btn--outline" [disabled]="visitText().trim().length < 3 || state.busy()">Enregistrer</button>
            </form>
          }
        </section>

        <section class="panel bl-stack mat-risks" aria-label="Facteurs de risque">
          <strong class="bl-h2"><mc-icon name="warning" aria-hidden="true"></mc-icon> Facteurs de risque</strong>
          @for (r of f.follow.risks; track $index) {
            <div class="mat-risk"><span class="mat-dot" [class.mat-dot--danger]="r.level === 'danger'" [class.mat-dot--warning]="r.level === 'warning'" aria-hidden="true"></span><span>{{ r.text }}</span>
              @if (r.id !== null && state.canEdit() && f.status === 'En cours') { <button type="button" class="img-del" [attr.aria-label]="'Retirer ' + r.text" (click)="removeRisk(r.id)"><mc-icon name="close" aria-hidden="true"></mc-icon></button> }</div>
          } @empty { <span class="adm-muted">Aucun facteur de risque connu.</span> }
          @if (state.canEdit() && f.status === 'En cours') {
            <form class="bl-stack" (submit)="$event.preventDefault(); addRisk()">
              <input class="adm-input" placeholder="Ajouter un facteur de risque" aria-label="Facteur de risque" [value]="riskText()" (input)="riskText.set($any($event.target).value)" />
              <div class="chips"><button type="button" class="chip chip--sm" [class.chip--on]="riskLevel() === 'warning'" (click)="riskLevel.set('warning')">À surveiller</button><button type="button" class="chip chip--sm" [class.chip--on]="riskLevel() === 'danger'" (click)="riskLevel.set('danger')">Majeur</button></div>
              <button type="submit" class="btn btn--outline" [disabled]="riskText().trim().length < 3 || state.busy()">Ajouter</button>
            </form>
          }
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuiviComponent {
  protected readonly state = inject(DossierState);
  private readonly api = inject(MaternityService);

  protected readonly file = this.state.file;
  protected readonly visitDate = signal(today());
  protected readonly visitType = signal('CPN');
  protected readonly visitText = signal('');
  protected readonly riskText = signal('');
  protected readonly riskLevel = signal<'warning' | 'danger'>('warning');

  protected facts(): { k: string; v: string }[] {
    const m = this.file()?.mother;
    return m ? [{ k: 'Terme calculé', v: m.term }, { k: 'Date prévue', v: m.due }, { k: 'Gestité / parité', v: m.gp }, { k: 'Groupe sanguin', v: m.blood_group ?? '—' }] : [];
  }

  protected addVisit(): void {
    this.state.run((id) => this.api.addVisit(id, this.visitDate(), this.visitType(), this.visitText().trim()), 'Consultation enregistrée.', () => this.visitText.set(''));
  }

  protected addRisk(): void {
    this.state.run((id) => this.api.addRisk(id, this.riskText().trim(), this.riskLevel()), 'Facteur de risque ajouté.', () => this.riskText.set(''));
  }

  protected removeRisk(riskId: number): void {
    this.state.run(() => this.api.removeRisk(riskId), 'Facteur de risque retiré.');
  }
}
