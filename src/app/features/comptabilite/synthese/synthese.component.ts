import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { Summary } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Mois « AAAA-MM » décalé de n mois (calcul de calendrier local, jamais via une chaîne ISO UTC). */
export function shiftMonth(code: string, delta: number): string {
  const [y, m] = code.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Synthèse : recettes, dépenses, trésorerie, créances, dettes fournisseurs du mois (mêmes sources que les autres écrans) et six mois d'historique. */
@Component({
  imports: [IconComponent],
  selector: 'app-acc-synthese',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">{{ data()?.period?.label }}</span><h1 class="page__title">Synthèse</h1></div>
        <div class="ac-nav" role="group" aria-label="Mois">
          <button type="button" class="btn btn--ghost" aria-label="Mois précédent" (click)="shift(-1)"><mc-icon name="chevron_left" aria-hidden="true"></mc-icon></button>
          <button type="button" class="btn btn--ghost" (click)="period.set(now)">Ce mois</button>
          <button type="button" class="btn btn--ghost" aria-label="Mois suivant" [disabled]="period() >= now" (click)="shift(1)"><mc-icon name="chevron_right" aria-hidden="true"></mc-icon></button>
        </div>
      </div>
      @if (data(); as d) {
        <div class="ac-kpis">
          @for (k of d.kpis; track k.key) {
            <section class="panel ac-kpi" [class.ac-kpi--warn]="k.key === 'expenses' || k.key === 'receivables'" [class.ac-kpi--bad]="k.key === 'debts'" [attr.aria-label]="k.label">
              <span class="adm-muted">{{ k.label }}</span><strong class="ac-kpi__v">{{ fcfa(k.value) }}</strong><small class="adm-muted">{{ k.sub }}</small>
            </section>
          }
        </div>
        <section class="panel" aria-label="Recettes et dépenses">
          <div class="ac-chart__head"><strong>Recettes et dépenses</strong>
            <span class="ac-legend"><span><i class="ac-dot ac-dot--in"></i>Recettes</span><span><i class="ac-dot ac-dot--out"></i>Dépenses</span></span></div>
          <div class="ac-chart" role="img" [attr.aria-label]="chartLabel()">
            @for (m of bars(); track m.label) {
              <div class="ac-chart__col"><div class="ac-chart__bars">
                <div class="ac-bar ac-bar--in" [style.height.%]="m.r" [attr.title]="'Recettes ' + fcfa(m.receipts)"></div>
                <div class="ac-bar ac-bar--out" [style.height.%]="m.e" [attr.title]="'Dépenses ' + fcfa(m.expenses)"></div></div>
                <span class="adm-muted">{{ m.label }}</span></div>
            }
          </div>
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SyntheseComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);

  protected readonly fcfa = fcfa;
  protected readonly now = currentMonth();
  protected readonly period = signal(currentMonth());
  protected readonly data = signal<Summary | null>(null);
  protected readonly bars = computed(() => {
    const months = this.data()?.months ?? [];
    const max = Math.max(1, ...months.flatMap((m) => [m.receipts, m.expenses]));
    return months.map((m) => ({ ...m, r: Math.round((m.receipts / max) * 100), e: Math.round((m.expenses / max) * 100) }));
  });
  protected readonly chartLabel = computed(() => (this.data()?.months ?? []).map((m) => `${m.label} : recettes ${fcfa(m.receipts)}, dépenses ${fcfa(m.expenses)}`).join(' ; '));

  constructor() {
    effect(() => {
      this.api.summary(this.period()).subscribe({ next: (s) => this.data.set(s), error: (e) => this.toast.error(errorText(e)) });
    });
  }

  protected shift(delta: number): void {
    this.period.set(shiftMonth(this.period(), delta));
  }
}
