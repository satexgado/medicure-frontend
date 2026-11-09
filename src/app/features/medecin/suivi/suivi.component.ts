import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { dayLong, localToday } from '../../../core/utils/time.util';
import { CareTaskRow } from '../data/medical.model';
import { MedicalService } from '../data/medical.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const FILTERS = ['Tous', 'À faire', 'Fait', 'Non fait', 'Reporté', 'En retard'] as const;
const VIEW: Record<CareTaskRow['status'], { icon: string; tone: string }> = {
  Fait: { icon: 'check', tone: 'success' },
  'Non fait': { icon: 'close', tone: 'danger' },
  Reporté: { icon: 'schedule', tone: 'info' },
  'En retard': { icon: 'alarm', tone: 'warning' },
  'À faire': { icon: 'radio_button_unchecked', tone: 'neutral' },
};
const REFRESH_MS = 60_000;

/** « Suivi des soins » : soins prescrits à mes patients aujourd'hui et leur réalisation par les infirmiers (lecture seule). */
@Component({
  imports: [IconComponent],
  selector: 'app-suivi',
  templateUrl: './suivi.component.html',
  styleUrl: './suivi.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SuiviComponent {
  private readonly api = inject(MedicalService);

  protected readonly filters = FILTERS;
  protected readonly view = VIEW;
  protected readonly rows = signal<CareTaskRow[] | null>(null);
  protected readonly filter = signal<(typeof FILTERS)[number]>('Tous');
  protected readonly failed = signal(false);
  protected readonly today = dayLong(localToday());

  protected readonly counts = computed(() => {
    const list = this.rows() ?? [];
    return Object.fromEntries(FILTERS.map((f) => [f, f === 'Tous' ? list.length : list.filter((r) => r.status === f).length]));
  });
  protected readonly shown = computed(() => (this.rows() ?? []).filter((r) => this.filter() === 'Tous' || r.status === this.filter()));
  protected readonly late = computed(() => (this.rows() ?? []).filter((r) => r.status === 'En retard'));

  protected readonly lateText = computed(() => {
    const late = this.late();
    const list = late.map((r) => `${r.acte} pour ${r.patient}, prévu à ${r.time}`).join(' ; ');
    return `${late.length} soin${late.length > 1 ? 's dépassent' : ' dépasse'} leur horaire : ${list}.`;
  });

  constructor() {
    this.load();
    const timer = setInterval(() => this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private load(): void {
    this.api.careTasks().subscribe({
      next: (r) => {
        this.rows.set(r);
        this.failed.set(false);
        this.api.lateCare.set(r.filter((x) => x.status === 'En retard').length);
      },
      error: () => this.failed.set(true),
    });
  }
}
