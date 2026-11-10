import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, effect, inject, input } from '@angular/core';
import { GuideService } from '../../../core/guide/guide.service';
import { PatientFileStore } from '../data/patient-file.store';
import { ImgTabComponent } from './tabs/img-tab.component';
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

/** Consultation à sept onglets : examen, ordonnance, analyses, imagerie, plan de soins, courrier, clôture ; tiroir « Dossier » (touche D) à côté. */
@Component({
  selector: 'app-consultation-page',
  imports: [IconComponent, RouterLink, TabsScrollDirective, ExamTabComponent, OrdoTabComponent, LabTabComponent, ImgTabComponent, PlanTabComponent, CourrierTabComponent, CloseTabComponent],
  templateUrl: './consultation-page.component.html',
  styleUrl: './consultation-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsultationPageComponent {
  protected readonly store = inject(ConsultationStore);
  protected readonly guide = inject(GuideService);
  protected readonly file = inject(PatientFileStore);

  /** Identifiant de la consultation (paramètre de route `:id`). */
  readonly id = input.required<string>();

  protected readonly tabs = computed<TabView[]>(() => {
    const c = this.store.data()?.counts;
    const all: TabView[] = [
      { key: 'exam', icon: 'edit_note', label: 'Examen', count: 0 },
      { key: 'ordo', icon: 'medication', label: 'Ordonnance', count: c?.ordo ?? 0 },
      { key: 'lab', icon: 'biotech', label: 'Analyses', count: c?.lab ?? 0 },
      { key: 'img', icon: 'radiology', label: 'Imagerie', count: c?.img ?? 0 },
      { key: 'plan', icon: 'assignment', label: 'Plan de soins', count: c?.plan ?? 0 },
      { key: 'courrier', icon: 'mail', label: 'Courrier', count: 0 },
      { key: 'close', icon: 'task_alt', label: 'Clôture', count: 0 },
    ];
    return all.filter((t) => !(t.key === 'close' && this.store.readOnly())); // pas de clôture en lecture seule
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
    // Le bandeau patient propose le bouton « Dossier » seulement pendant une consultation.
    this.file.consulting.set(true);
    inject(DestroyRef).onDestroy(() => { this.file.consulting.set(false); this.file.dossierOpen.set(false); });
  }

  /** Touche D : ouvre ou ferme le tiroir « Dossier » (sauf pendant une saisie). */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    const t = e.target;
    if (e.key.toLowerCase() !== 'd' || e.ctrlKey || e.metaKey || e.altKey || (t instanceof Element && t.closest('input, textarea, select, [contenteditable]'))) return;
    this.file.dossierOpen.update((o) => !o);
  }
}
