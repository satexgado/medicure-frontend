import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { Period } from './data/direction.model';
import { DirectionStore } from './data/direction.store';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Cadre des tableaux de direction : période, service et exports (mêmes filtres que ce qui est affiché) au-dessus de la page courante. */
@Component({
  selector: 'app-direction-layout',
  imports: [IconComponent, RouterOutlet],
  providers: [DirectionStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dr-bar">
      <div class="segmented" role="group" aria-label="Période">
        @for (p of periods(); track p.key) {
          <button type="button" [class.segmented--on]="store.period() === p.key" [attr.aria-pressed]="store.period() === p.key" (click)="store.setPeriod(p.key)">{{ p.label }}</button>
        }
      </div>
      <div class="chips" role="group" aria-label="Service">
        @for (s of services(); track s.key) {
          <button type="button" class="chip chip--sm chip--round" [class.chip--on]="store.service() === s.key" [attr.aria-pressed]="store.service() === s.key" (click)="store.setService(s.key)">{{ s.label }}</button>
        }
      </div>
      @if (canExport()) {
        <div class="dr-bar__exports">
          <button type="button" class="btn btn--secondary" (click)="store.export('pdf')"><mc-icon name="picture_as_pdf" aria-hidden="true"></mc-icon>PDF</button>
          <button type="button" class="btn btn--secondary" (click)="store.export('csv')"><mc-icon name="table_view" aria-hidden="true"></mc-icon>Excel</button>
        </div>
      }
    </div>
    <router-outlet />
  `,
})
export class DirectionLayoutComponent {
  protected readonly store = inject(DirectionStore);
  private readonly auth = inject(AuthService);

  protected readonly canExport = computed(() => this.auth.hasPermission(Permission.DirectionExporter));
  protected readonly periods = computed(() => Object.entries(this.store.data()?.options.periods ?? { jour: "Aujourd'hui", semaine: 'Semaine', mois: 'Mois' }).map(([key, label]) => ({ key: key as Period, label })));
  protected readonly services = computed(() => Object.entries(this.store.data()?.options.services ?? { all: 'Tous services' }).map(([key, label]) => ({ key, label })));

  constructor() {
    this.store.load();
  }
}
