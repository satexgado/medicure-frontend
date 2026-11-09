import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TabsScrollDirective } from '../../../shared/ui/tabs-scroll/tabs-scroll.directive';
import { ConsultationStore, ConsultationTab } from './consultation.store';
import { CloseTabComponent } from './tabs/close-tab.component';
import { CourrierTabComponent } from './tabs/courrier-tab.component';
import { ExamTabComponent } from './tabs/exam-tab.component';
import { LabTabComponent } from './tabs/lab-tab.component';
import { OrdoTabComponent } from './tabs/ordo-tab.component';
import { PlanTabComponent } from './tabs/plan-tab.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface TabView {
  key: ConsultationTab;
  icon: string;
  label: string;
  count: number;
}

/** Consultation à six onglets : examen, ordonnance, analyses, plan de soins, courrier, clôture. */
@Component({
  selector: 'app-consultation-page',
  imports: [IconComponent, RouterLink, TabsScrollDirective, ExamTabComponent, OrdoTabComponent, LabTabComponent, PlanTabComponent, CourrierTabComponent, CloseTabComponent],
  templateUrl: './consultation-page.component.html',
  styleUrl: './consultation-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsultationPageComponent {
  protected readonly store = inject(ConsultationStore);

  /** Identifiant de la consultation (paramètre de route `:id`). */
  readonly id = input.required<string>();

  protected readonly tabs = computed<TabView[]>(() => {
    const c = this.store.data()?.counts;
    return [
      { key: 'exam', icon: 'edit_note', label: 'Examen', count: 0 },
      { key: 'ordo', icon: 'medication', label: 'Ordonnance', count: c?.ordo ?? 0 },
      { key: 'lab', icon: 'biotech', label: 'Analyses', count: c?.lab ?? 0 },
      { key: 'plan', icon: 'assignment', label: 'Plan de soins', count: c?.plan ?? 0 },
      { key: 'courrier', icon: 'mail', label: 'Courrier', count: 0 },
      { key: 'close', icon: 'task_alt', label: 'Clôture', count: 0 },
    ];
  });

  protected readonly banner = computed(() => {
    const c = this.store.data();
    if (!c) return null;
    if (c.status === 'cloturee') return `Consultation clôturée à ${c.closed_at} : lecture seule.`;
    if (!c.can_modify) return `Consultation de ${c.practitioner.short_name} : lecture seule.`;
    return null;
  });

  constructor() {
    effect(() => this.store.load(Number(this.id())));
  }
}
