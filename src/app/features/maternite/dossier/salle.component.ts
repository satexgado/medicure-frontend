import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { MaternityService } from '../data/maternity.service';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface ExamForm {
  dilation: string;
  fhr: string;
  descent: string;
  contractions: string;
  bp: string;
  temp: string;
}

/** Repère du dessin SVG du partogramme : 640 × 320, 50 px par heure, 30 px par cm (valeurs de la maquette). */
const X = (h: number): number => 40 + h * 50;
const Y = (cm: number): number => 310 - cm * 30;

/** Salle de naissance : partogramme (lignes d'alerte et d'action calculées par le serveur, l'interface ne fait que dessiner), examens horodatés, nouvel examen, passage à l'accouchement. */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-salle',
  template: `
    @if (file(); as f) {
      @if (!f.labor) {
        <section class="panel bl-stack" aria-label="Admission en salle de naissance">
          <strong class="bl-h2">Cette patiente n'est pas en salle de naissance</strong>
          @if (f.status === 'Accouchée') { <span class="adm-muted">Accouchement enregistré : voir le nouveau-né et le post-partum.</span> }
          @else if (state.canCreate()) {
            <span class="adm-muted">Choisissez la salle d'admission.</span>
            <div class="chips">@for (r of state.options()?.rooms; track r) { <button type="button" class="chip" [class.chip--on]="room() === r" (click)="room.set(r)">{{ r }}</button> }</div>
            <button type="button" class="btn btn--primary btn--lg" [disabled]="state.busy()" (click)="admit()">Admettre en {{ room().toLowerCase() }}</button>
          }
        </section>
      } @else {
        @let l = f.labor;
        <div class="mat-labor">
          <section class="panel bl-stack" aria-label="Partogramme">
            <div class="mat-chart__head"><strong class="bl-h2">Partogramme · dilatation (cm)</strong>
              <span class="ac-legend"><span><i class="ac-dot ac-dot--out"></i>Alerte</span><span><i class="mat-dot mat-dot--danger"></i>Action</span></span></div>
            @if (l.chart; as c) {
              <svg class="mat-chart" viewBox="0 0 640 320" preserveAspectRatio="none" role="img" [attr.aria-label]="chartLabel()">
                @for (g of gridY; track g) { <line x1="40" x2="640" [attr.y1]="y(g)" [attr.y2]="y(g)" stroke="var(--color-border)" stroke-width="1" /><text x="30" [attr.y]="y(g) + 4" text-anchor="end" class="mat-chart__label">{{ g }}</text> }
                @for (h of gridX(c.hours_shown); track h) { <line [attr.x1]="x(h)" [attr.x2]="x(h)" y1="10" y2="310" stroke="var(--color-border)" stroke-width="1" />
                  @if (h % 2 === 0) { <text [attr.x]="x(h)" y="318" text-anchor="middle" class="mat-chart__label">{{ clock(c.start, h) }}</text> } }
                <line [attr.x1]="x(c.alert[0][0])" [attr.y1]="y(c.alert[0][1])" [attr.x2]="x(c.alert[1][0])" [attr.y2]="y(c.alert[1][1])" stroke="var(--color-warning)" stroke-width="2.5" stroke-dasharray="7 5" />
                <line [attr.x1]="x(c.action[0][0])" [attr.y1]="y(c.action[0][1])" [attr.x2]="x(c.action[1][0])" [attr.y2]="y(c.action[1][1])" stroke="var(--color-danger)" stroke-width="2.5" />
                <polyline [attr.points]="polyline()" fill="none" stroke="var(--color-accent)" stroke-width="3" />
                @for (p of c.points; track p.time) { <circle [attr.cx]="x(p.h)" [attr.cy]="y(p.dilation)" r="6" [attr.fill]="p.past_action ? 'var(--color-danger)' : p.behind_alert ? 'var(--color-warning)' : 'var(--color-accent)'" stroke="var(--color-surface)" stroke-width="2" /> }
              </svg>
            } @else {
              <p class="bl-empty adm-muted">{{ l.phase === 'attente' ? 'Aucun examen : le partogramme apparaît dès le premier.' : 'Phase de latence : les lignes d’alerte et d’action commencent à 4 cm.' }}</p>
            }
            @if (l.alert) { <div class="bl-note" [class.bl-note--warn]="!l.action_crossed" [class.mat-note--danger]="l.action_crossed" role="alert"><mc-icon name="warning" aria-hidden="true"></mc-icon>{{ l.alert }}</div> }
          </section>

          <section class="panel panel--flush" role="table" aria-label="Examens">
            <div class="mat-exam mat-exam--head" role="row"><span>Heure</span><span>Dilatation</span><span>Descente</span><span>RCF</span><span>Contractions /10 min</span><span>TA · T°</span></div>
            @for (r of l.rows; track r.time) {
              <div class="mat-exam" role="row"><strong>{{ r.time }}</strong><span>{{ dec(r.dilation) }} cm</span><span>{{ r.descent ?? '—' }}{{ r.descent === null ? '' : '/5' }}</span><span [class.ac-late]="r.fhr_alert">{{ r.fhr }}</span><span>{{ r.contractions ?? '—' }}</span><span>{{ r.mother }}</span></div>
            } @empty { <p class="bl-empty adm-muted">Aucun examen.</p> }
          </section>

          @if (state.canEdit()) {
            <form class="panel bl-stack" aria-label="Nouvel examen" (submit)="$event.preventDefault(); addExam()">
              <strong class="bl-h2">Nouvel examen</strong>
              <div class="mat-exam-form">
                <label class="adm-field"><span>Dilatation (cm)</span><input class="adm-input" inputmode="decimal" [value]="form().dilation" (input)="edit({ dilation: $any($event.target).value })" /></label>
                <label class="adm-field"><span>RCF (bpm)</span><input class="adm-input" inputmode="numeric" [value]="form().fhr" (input)="edit({ fhr: $any($event.target).value })" /></label>
                <label class="adm-field"><span>Descente (0–5)</span><input class="adm-input" inputmode="numeric" [value]="form().descent" (input)="edit({ descent: $any($event.target).value })" /></label>
                <label class="adm-field"><span>Contractions /10 min</span><input class="adm-input" inputmode="numeric" [value]="form().contractions" (input)="edit({ contractions: $any($event.target).value })" /></label>
                <label class="adm-field"><span>TA (ex. 12/8)</span><input class="adm-input" [value]="form().bp" (input)="edit({ bp: $any($event.target).value })" /></label>
                <label class="adm-field"><span>T° (°C)</span><input class="adm-input" inputmode="decimal" [value]="form().temp" (input)="edit({ temp: $any($event.target).value })" /></label>
              </div>
              <div class="bl-row-end">
                <button type="submit" class="btn btn--outline btn--lg" [class.btn--off]="!examOk()" [disabled]="!examOk() || state.busy()">Ajouter (horodaté)</button>
                @if (state.canCreate()) { <button type="button" class="btn btn--primary btn--lg" (click)="toBirth()">Passer à l'accouchement</button> }
              </div>
            </form>
          }
        </div>
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SalleComponent {
  protected readonly state = inject(DossierState);
  private readonly api = inject(MaternityService);
  private readonly router = inject(Router);

  protected readonly file = this.state.file;
  protected readonly gridY = [0, 2, 4, 6, 8, 10];
  protected readonly x = X;
  protected readonly y = Y;
  protected readonly room = linkedSignal(() => this.state.options()?.rooms?.[0] ?? '');
  protected readonly form = signal<ExamForm>({ dilation: '', fhr: '', descent: '', contractions: '', bp: '', temp: '' });
  protected readonly examOk = computed(() => {
    const f = this.form();
    return f.dilation.trim() !== '' && !Number.isNaN(Number(f.dilation.replace(',', '.'))) && /^\d+$/.test(f.fhr.trim());
  });

  /** Virgule décimale française. */
  protected dec(v: number): string {
    return String(v).replace('.', ',');
  }

  protected gridX(hours: number): number[] {
    return Array.from({ length: hours + 1 }, (_, h) => h);
  }

  protected clock(start: string, hours: number): string {
    const [h, m] = start.split(':').map(Number);
    const total = h * 60 + m + hours * 60;
    return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  }

  protected polyline(): string {
    return (this.file()?.labor?.chart?.points ?? []).map((p) => `${X(p.h)},${Y(p.dilation)}`).join(' ');
  }

  protected chartLabel(): string {
    return (this.file()?.labor?.chart?.points ?? []).map((p) => `${p.time} : ${p.dilation} cm`).join(' ; ');
  }

  protected edit(patch: Partial<ExamForm>): void {
    this.form.update((f) => ({ ...f, ...patch }));
  }

  protected admit(): void {
    this.state.run((id) => this.api.admit(id, this.room()), 'Patiente admise en salle de naissance.');
  }

  protected addExam(): void {
    const l = this.file()?.labor;
    if (!l || !this.examOk()) return;
    const f = this.form();
    const num = (v: string): number | null => (v.trim() === '' ? null : Number(v.replace(',', '.')));
    this.state.run(
      () => this.api.addExam(l.id, { dilation: Number(f.dilation.replace(',', '.')), fhr: Number(f.fhr), descent: num(f.descent), contractions: num(f.contractions), bp: f.bp.trim() || null, temp: num(f.temp) }),
      'Examen ajouté.',
      () => this.form.set({ dilation: '', fhr: '', descent: '', contractions: '', bp: '', temp: '' }),
    );
  }

  protected toBirth(): void {
    void this.router.navigate(['/maternite/dossier', this.file()?.id, 'accouchement']);
  }
}
