import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { MaternityService } from '../data/maternity.service';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Nouveau-né : Apgar (rouge sous le seuil), biométrie, soins immédiats et vaccins horodatés avec leur auteur. */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-nouveau-ne',
  template: `
    @if (file(); as f) {
      @if (!f.birth || !f.newborn) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>Le dossier du nouveau-né se crée à l'enregistrement de l'accouchement.</div>
      } @else {
        <section class="bl-stack" aria-label="Nouveau-né">
          <div class="bl-note bl-note--ok" role="status"><mc-icon name="link" aria-hidden="true"></mc-icon><span><strong>Dossier {{ f.baby?.code }} créé et lié à la mère</strong><br />{{ f.baby?.name }} · né(e) le {{ f.birth.date }} à {{ f.birth.time }} · {{ f.birth.sex_label.toLowerCase() }}</span></div>

          <strong class="bl-h2">Score d'Apgar</strong>
          <div class="mat-apgar">
            @for (m of state.options()?.apgar_minutes; track m) {
              <div class="bl-crit"><strong>{{ m }} min</strong>
                <div class="bl-opts" role="group" [attr.aria-label]="'Apgar ' + m + ' minutes'">
                  @for (v of scores; track v) { <button type="button" class="chip chip--sm bl-opt" [class.chip--on]="apgar()[m] === v" [class.mat-low]="apgar()[m] === v && v < (state.options()?.apgar_alert_below ?? 7)" [attr.aria-pressed]="apgar()[m] === v" [disabled]="!state.canEdit()" (click)="setApgar(m, v)">{{ v }}</button> }
                </div></div>
            }
          </div>

          <div class="mat-bio">
            @for (b of bio; track b.key) { <label class="adm-field"><span>{{ b.label }}</span><input class="adm-input" inputmode="decimal" [value]="biometry()[b.key]" [disabled]="!state.canEdit()" (input)="setBio(b.key, $any($event.target).value)" /></label> }
          </div>
          @if (state.canEdit()) { <div class="bl-row-end"><button type="button" class="btn btn--outline btn--lg" [disabled]="state.busy()" (click)="save()">Enregistrer l'Apgar et la biométrie</button></div> }

          <strong class="bl-h2">Soins immédiats et vaccins</strong>
          <div class="mat-care">
            @for (c of f.newborn.care; track c.label) {
              <button type="button" class="bl-check" [class.bl-check--on]="c.done" [disabled]="!state.canEdit() || state.busy()" [attr.aria-pressed]="c.done" (click)="toggle(c.label, !c.done)">
                <mc-icon [name]="c.done ? 'check_circle' : 'radio_button_unchecked'" class="bl-check__icon" aria-hidden="true"></mc-icon>
                <span class="bl-check__txt"><strong>{{ c.label }}</strong>@if (c.done) { <span class="adm-muted">{{ c.by }} · {{ c.at }}</span> }</span>
              </button>
            }
          </div>
        </section>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NouveauNeComponent {
  protected readonly state = inject(DossierState);
  private readonly api = inject(MaternityService);

  protected readonly file = this.state.file;
  protected readonly scores = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  protected readonly bio = [
    { key: 'weight_g' as const, label: 'Poids (g)' },
    { key: 'height_cm' as const, label: 'Taille (cm)' },
    { key: 'head_cm' as const, label: 'Périmètre crânien (cm)' },
  ];
  protected readonly apgar = signal<Record<number, number | null>>({});
  protected readonly biometry = signal<Record<'weight_g' | 'height_cm' | 'head_cm', string>>({ weight_g: '', height_cm: '', head_cm: '' });

  constructor() {
    // Amorce les saisies une fois par dossier ; les réponses du serveur ne les écrasent pas.
    let loaded: number | null = null;
    effect(() => {
      const f = this.file();
      if (!f?.newborn || loaded === f.id) return;
      loaded = f.id;
      this.apgar.set({ 1: f.newborn.apgar['1'], 5: f.newborn.apgar['5'], 10: f.newborn.apgar['10'] });
      const b = f.newborn.biometry;
      this.biometry.set({ weight_g: b.weight_g?.toString() ?? '', height_cm: b.height_cm?.toString() ?? '', head_cm: b.head_cm?.toString() ?? '' });
    });
  }

  protected setApgar(minute: number, value: number): void {
    this.apgar.update((a) => ({ ...a, [minute]: value }));
  }

  protected setBio(key: 'weight_g' | 'height_cm' | 'head_cm', value: string): void {
    this.biometry.update((b) => ({ ...b, [key]: value }));
  }

  protected save(): void {
    const birth = this.file()?.birth;
    if (!birth) return;
    const a = this.apgar();
    const b = this.biometry();
    const num = (v: string): number | null => (v.trim() === '' ? null : Number(v.replace(',', '.')));
    this.state.run(() => this.api.newborn(birth.id, { apgar_1: a[1] ?? null, apgar_5: a[5] ?? null, apgar_10: a[10] ?? null, weight_g: num(b.weight_g), height_cm: num(b.height_cm), head_cm: num(b.head_cm) }), 'Données du nouveau-né enregistrées.');
  }

  protected toggle(care: string, done: boolean): void {
    const birth = this.file()?.birth;
    if (birth) this.state.run(() => this.api.care(birth.id, care, done));
  }
}
