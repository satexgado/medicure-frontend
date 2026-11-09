import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { GRAVITY_TONE, Indicators } from '../data/quality.model';
import { QualityService } from '../data/quality.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Indicateurs qualité : incidents par type et gravité sur l'année, délai moyen de traitement par gravité (objectif d'analyse des incidents graves), repères. */
@Component({
  imports: [IconComponent],
  selector: 'app-qlt-indicateurs',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">Année {{ year() }}</span><h1 class="page__title">Indicateurs qualité</h1></div>
        <div class="ac-nav" role="group" aria-label="Année">
          <button type="button" class="btn btn--ghost" aria-label="Année précédente" (click)="year.set(year() - 1)"><mc-icon name="chevron_left" aria-hidden="true"></mc-icon></button>
          <button type="button" class="btn btn--ghost" aria-label="Année suivante" [disabled]="year() >= now" (click)="year.set(year() + 1)"><mc-icon name="chevron_right" aria-hidden="true"></mc-icon></button>
        </div>
      </div>
      @if (data(); as d) {
        <div class="qlt-kpis">@for (k of d.kpis; track k.key) { <div class="panel qlt-kpi" [class.qlt-kpi--bad]="k.key === 'late' && k.value !== '0'"><span class="adm-muted">{{ k.label }}</span><strong>{{ k.value }}</strong></div> }</div>
        <div class="qlt-two">
          <section class="panel panel--flush" role="table" aria-label="Incidents par type et gravité">
            <div class="qlt-matrix qlt-matrix--head" role="row"><span>Type</span>@for (g of d.gravities; track g) { <span class="ac-num">{{ g }}</span> }<span class="ac-num">Total</span></div>
            @for (m of d.matrix; track m.type) {
              <div class="qlt-matrix" role="row"><strong>{{ m.type }}</strong>
                @for (c of m.cells; track $index) { <span class="qlt-cell" [class.qlt-cell--zero]="c === 0" [style.background]="cellBg(c, $index)" [style.color]="$index === 3 && c ? 'var(--color-on-danger)' : null">{{ c }}</span> }
                <strong class="ac-num">{{ m.total }}</strong></div>
            }
          </section>
          <section class="panel bl-stack" aria-label="Délai moyen de traitement">
            <strong class="bl-h2">Délai moyen de traitement (jours)</strong>
            @for (x of d.delays; track x.gravity) {
              <div class="qlt-delay"><span>{{ x.gravity }}</span><span class="qlt-progress"><span class="qlt-progress__bar" [style.width.%]="width(x.days)" [style.background]="x.gravity === 'Critique' ? 'var(--color-danger)' : tone[x.gravity].fg"></span></span><strong>{{ x.days === null ? '—' : dec(x.days) }}</strong></div>
            }
            <small class="adm-muted">Objectif : incidents graves analysés sous {{ d.target_days }} jours. Délai = de la déclaration à la clôture.</small>
          </section>
        </div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IndicateursComponent {
  private readonly api = inject(QualityService);
  private readonly toast = inject(ToastService);

  protected readonly tone = GRAVITY_TONE;
  protected readonly now = new Date().getFullYear();
  protected readonly year = signal(new Date().getFullYear());
  protected readonly data = signal<Indicators | null>(null);
  private readonly max = computed(() => Math.max(1, ...(this.data()?.matrix.flatMap((m) => m.cells) ?? [1])));
  private readonly maxDays = computed(() => Math.max(12, ...(this.data()?.delays.map((d) => d.days ?? 0) ?? [])));

  constructor() {
    effect(() => {
      this.api.indicators(this.year()).subscribe({ next: (d) => this.data.set(d), error: (e) => this.toast.error(errorText(e)) });
    });
  }

  protected dec(v: number): string {
    return String(v).replace('.', ',');
  }

  protected width(days: number | null): number {
    return days === null ? 0 : Math.round((days / this.maxDays()) * 100);
  }

  /** Intensité d'une case : vert léger pour les gravités faibles, orangé pour « grave », rouge plein pour « critique » (comme la maquette). */
  protected cellBg(v: number, gravityIndex: number): string {
    if (!v) return 'var(--color-bg)';
    if (gravityIndex === 3) return 'var(--color-danger)';
    if (gravityIndex === 2) return 'var(--color-severe-tint)';
    return v / this.max() > 0.5 ? 'var(--color-accent-strong-tint)' : 'var(--color-accent-tint)';
  }
}
