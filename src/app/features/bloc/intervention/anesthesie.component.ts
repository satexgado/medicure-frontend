import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BlocService } from '../data/bloc.service';
import { ReadingBody } from '../data/bloc.model';
import { SurgeryState } from './surgery-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface ReadingDraft {
  bp: string;
  hr: string;
  spo2: string;
  etco2: string;
  event: string;
}

const EMPTY: ReadingDraft = { bp: '', hr: '', spo2: '', etco2: '', event: '' };

/** Feuille d'anesthésie (relevés horodatés par le serveur, jamais modifiés) et salle de réveil : score d'Aldrete, sortie autorisée à partir du minimum. */
@Component({
  imports: [IconComponent],
  selector: 'app-bloc-anesthesie',
  template: `
    @if (s(); as op) {
      <div class="bl-two">
        <section class="bl-stack" aria-label="Feuille d'anesthésie">
          <h2 class="bl-h2">Feuille d'anesthésie</h2>
          <div class="panel panel--flush bl-sheet" role="table" aria-label="Relevés">
            <div class="bl-sheet__row bl-sheet__row--head" role="row"><span>Heure</span><span>TA</span><span>FC</span><span>SpO2</span><span>EtCO2</span><span>Produits / événements</span></div>
            @for (r of op.readings; track $index) {
              <div class="bl-sheet__row" role="row"><strong>{{ r.t }}</strong><span>{{ r.bp }}</span><span>{{ r.hr }}</span><span>{{ r.spo2 }}</span><span>{{ r.etco2 ?? '—' }}</span><span>{{ r.event ?? '—' }}</span></div>
            } @empty { <p class="bl-empty adm-muted">Aucun relevé pour l'instant.</p> }
          </div>
          @if (canRead()) {
            <form class="bl-form" (submit)="$event.preventDefault(); add()">
              <label class="adm-field"><span>TA (ex. 12/7)</span><input class="adm-input" inputmode="text" [value]="draft().bp" (input)="edit({ bp: $any($event.target).value })" /></label>
              <label class="adm-field"><span>FC</span><input class="adm-input" inputmode="numeric" [value]="draft().hr" (input)="edit({ hr: $any($event.target).value })" /></label>
              <label class="adm-field"><span>SpO2</span><input class="adm-input" inputmode="numeric" [value]="draft().spo2" (input)="edit({ spo2: $any($event.target).value })" /></label>
              <label class="adm-field"><span>EtCO2</span><input class="adm-input" inputmode="numeric" [value]="draft().etco2" (input)="edit({ etco2: $any($event.target).value })" /></label>
              <label class="adm-field bl-form__wide"><span>Produits / événements</span><input class="adm-input" [value]="draft().event" (input)="edit({ event: $any($event.target).value })" /></label>
              <button type="submit" class="btn btn--outline btn--lg" [disabled]="!draftOk() || state.busy()">Ajouter un relevé (horodaté)</button>
            </form>
          } @else if (op.status !== 'En salle' && op.status !== 'Réveil') {
            <span class="adm-muted">Les relevés se saisissent pendant l'intervention et au réveil.</span>
          }
        </section>

        <section class="panel bl-stack" aria-label="Salle de réveil">
          <h2 class="bl-h2">Salle de réveil · score d'Aldrete</h2>
          @for (c of op.aldrete.criteria; track c.key) {
            <div class="bl-crit">
              <strong>{{ c.label }}</strong>
              <div class="bl-opts" role="group" [attr.aria-label]="c.label">
                @for (o of c.options; track $index) {
                  <button type="button" class="chip chip--sm bl-opt" [class.chip--on]="c.value === $index" [attr.aria-pressed]="c.value === $index" [disabled]="!scoring()" (click)="score(c.key, $index)">{{ $index }} · {{ o }}</button>
                }
              </div>
            </div>
          }
          <div class="bl-score" [class.bl-score--ok]="op.aldrete.complete && op.aldrete.score >= op.aldrete.min" role="status"><span>Score</span><strong>{{ op.aldrete.score }} / 10</strong></div>
          @if (op.aldrete.released; as r) {
            <div class="bl-note bl-note--ok" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Sortie autorisée · {{ r.by }} {{ r.at }}</div>
          } @else {
            <button type="button" class="btn btn--primary btn--lg bl-wide" [class.btn--off]="!canRelease()" [disabled]="!canRelease()" (click)="release()">
              {{ canRelease() ? 'Autoriser la sortie de salle de réveil' : 'Score ≥ ' + op.aldrete.min + ' requis pour la sortie' }}
            </button>
          }
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnesthesieComponent {
  protected readonly state = inject(SurgeryState);
  private readonly api = inject(BlocService);

  protected readonly s = this.state.surgery;
  protected readonly draft = signal<ReadingDraft>({ ...EMPTY });
  protected readonly canRead = computed(() => this.state.canEdit() && ['En salle', 'Réveil'].includes(this.s()?.status ?? ''));
  protected readonly scoring = computed(() => this.state.canEdit() && !this.state.busy() && this.s()?.status === 'Réveil');
  protected readonly canRelease = computed(() => {
    const op = this.s();
    return !!op && this.state.canValidate() && op.status === 'Réveil' && op.aldrete.complete && op.aldrete.score >= op.aldrete.min && !this.state.busy();
  });
  protected readonly draftOk = computed(() => {
    const d = this.draft();
    return /^\d{1,3}\/\d{1,3}$/.test(d.bp.trim()) && Number.isFinite(Number(d.hr)) && d.hr.trim() !== '' && Number.isFinite(Number(d.spo2)) && d.spo2.trim() !== '';
  });

  protected edit(patch: Partial<ReadingDraft>): void {
    this.draft.update((d) => ({ ...d, ...patch }));
  }

  protected add(): void {
    if (!this.draftOk()) return;
    const d = this.draft();
    const body: ReadingBody = { bp: d.bp.trim(), hr: Number(d.hr), spo2: Number(d.spo2), etco2: d.etco2.trim() === '' ? null : Number(d.etco2), event: d.event.trim() || null };
    this.state.run((id) => this.api.addReading(id, body), 'Relevé ajouté.', () => this.draft.set({ ...EMPTY }));
  }

  protected score(key: string, value: number): void {
    this.state.run((id) => this.api.aldrete(id, key, value));
  }

  protected release(): void {
    this.state.run((id) => this.api.release(id), 'Sortie de salle de réveil autorisée.');
  }
}
