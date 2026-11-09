import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { saveBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa } from '../../caisse/data/cash.util';
import { FeeReport, FeeRow } from '../data/hr.model';
import { HrService, currentMonth, shiftMonth } from '../data/hr.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** État des honoraires du mois, calculé par le serveur depuis les encaissements réels et les gardes du planning. Salariés : gardes seulement. */
@Component({
  imports: [IconComponent],
  selector: 'app-hr-honoraires',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div>
          <span class="page__eyebrow">Calcul selon la règle de répartition de chaque praticien</span>
          <h1 class="page__title hr-month">
            <button type="button" class="icon-btn" aria-label="Mois précédent" (click)="go(-1)"><mc-icon name="chevron_left" aria-hidden="true"></mc-icon></button>
            {{ report()?.label ?? '…' }}
            <button type="button" class="icon-btn" aria-label="Mois suivant" (click)="go(1)"><mc-icon name="chevron_right" aria-hidden="true"></mc-icon></button>
          </h1>
        </div>
        <button type="button" class="btn btn--secondary" [disabled]="busy() || !report()" (click)="exportPay()"><mc-icon name="download" aria-hidden="true"></mc-icon>Exporter vers la paie</button>
      </div>
      @if (report(); as r) {
        <section class="panel panel--flush" role="table" aria-label="Honoraires">
          <div class="hr-row hr-row--fees hr-row--head" role="row"><span>Praticien</span><span>Statut</span><span>Actes</span><span class="ac-num">Chiffre généré</span><span>Part praticien</span><span>Gardes</span><span class="ac-num">Honoraires</span></div>
          @for (f of r.rows; track f.staff_id) {
            <div class="hr-row hr-row--fees" role="row">
              <span class="hr-cell"><strong>{{ f.name }}</strong><small class="adm-muted">{{ f.specialty }}</small></span>
              <span>{{ f.status }}</span>
              <span>{{ f.acts }}</span>
              <span class="ac-num">{{ fcfa(f.revenue) }}</span>
              <span class="hr-pct">
                @if (f.salaried || !canSet()) { <span>{{ f.salaried ? '—' : f.percent + ' %' }}</span> }
                @else { <input class="adm-input hr-pct__in" inputmode="numeric" [attr.aria-label]="'Part de ' + f.name" [value]="f.percent" (change)="setPercent(f, $any($event.target).value, $any($event.target))" /><span>%</span> }
              </span>
              <span>{{ f.guards }}@if (f.guards) { <small class="adm-muted"> × {{ fcfa(f.guard_fee / f.guards) }}</small> }</span>
              <strong class="ac-num">{{ fcfa(f.fee) }}</strong>
            </div>
          } @empty { <p class="bl-empty adm-muted">Aucun praticien à rémunérer.</p> }
          <div class="hr-total"><span>Total honoraires</span><strong>{{ fcfa(r.total) }}</strong></div>
        </section>
        <small class="adm-muted">Salariés : honoraires de garde seulement (forfait {{ fcfa(r.guard_fee) }} par garde faite). Vacataires et associés : pourcentage des actes encaissés, plus les gardes.</small>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HonorairesComponent {
  private readonly api = inject(HrService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly month = signal(currentMonth());
  protected readonly report = signal<FeeReport | null>(null);
  protected readonly busy = signal(false);
  protected readonly canSet = computed(() => this.auth.hasPermission(Permission.RhValider));

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.fees(this.month()).subscribe({ next: (r) => this.report.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected go(delta: number): void {
    this.month.set(shiftMonth(this.month(), delta));
    this.report.set(null);
    this.load();
  }

  protected setPercent(row: FeeRow, raw: string, field?: HTMLInputElement): void {
    const n = Number(String(raw).replace(/\s/g, ''));
    if (!Number.isInteger(n) || n < 0 || n > 100) {
      this.toast.error('La part est un nombre entier entre 0 et 100.');
      if (field) field.value = String(row.percent);   // le champ revient à la valeur enregistrée
      return;
    }
    if (n === row.percent) return;
    this.api.setPercent(row.staff_id, this.month(), n).subscribe({
      next: (r) => {
        this.report.set(r);
        this.toast.success(`Part de ${row.name} fixée à ${n} %.`);
      },
      error: (e) => {
        this.toast.error(errorText(e));
        if (field) field.value = String(row.percent);
      },
    });
  }

  protected exportPay(): void {
    this.busy.set(true);
    this.api.exportFees(this.month()).subscribe({
      next: (blob) => {
        this.busy.set(false);
        saveBlob(blob, `honoraires-${this.month()}.csv`);
        this.toast.success('État des honoraires exporté vers la paie.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
