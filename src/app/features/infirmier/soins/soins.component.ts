import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { toMinutes } from '../../../core/utils/time.util';
import { ChoicesService } from '../../../core/services/choices.service';
import { NurseTask } from '../data/nursing.model';
import { NursingStore } from '../data/nursing.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

interface Group {
  key: string;
  title: string;
  sub: string;
  tasks: NurseTask[];
}

const STATUS_VIEW: Record<string, { icon: string; tone: string }> = {
  Fait: { icon: 'check', tone: 'success' },
  'Non fait': { icon: 'close', tone: 'danger' },
  Reporté: { icon: 'schedule', tone: 'info' },
};
const REFRESH_MS = 60_000;

/** « Mes soins » : soins du jour par heure ou par patient, réalisés d'un geste (Fait) ou avec motif (Non fait, Reporter). */
@Component({
  imports: [PatientLinkDirective, IconComponent, RouterLink],
  selector: 'app-soins',
  templateUrl: './soins.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SoinsComponent {
  protected readonly store = inject(NursingStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Intégré à l'écran « Patient » : ne montre que les soins de ce patient (sans regroupement ni compteurs de service). */
  readonly patient = input<string | null>(null);
  /** Soin touché depuis la liste : mis en évidence. */
  readonly focus = input<number | null>(null);

  protected readonly statusView = STATUS_VIEW;
  private readonly choices = inject(ChoicesService);
  protected readonly delays = computed(() => this.choices.nursing().postpone_delays);
  protected readonly canAct = computed(() => this.auth.hasPermission(Permission.PrescriptionsSoinsModifier));

  protected readonly view = signal<'heure' | 'patient'>('heure');
  protected readonly sheet = signal<{ task: NurseTask; kind: 'non' | 'rep' } | null>(null);
  protected readonly reason = signal<string | null>(null);
  protected readonly delay = signal(60);
  protected readonly detail = signal('');
  protected readonly busy = signal(false);

  protected readonly reasons = computed(() => (this.sheet()?.kind === 'rep' ? this.choices.nursing().reporte : this.choices.nursing().non_fait));

  protected readonly groups = computed<Group[]>(() => {
    const only = this.patient();
    const tasks = this.store.tasks().filter((t) => !only || t.patient.code === only);
    const nowH = Math.floor(toMinutes(this.store.now() || '00:00') / 60);
    if (this.view() === 'heure') {
      const hours = [...new Set(tasks.map((t) => t.time.slice(0, 2)))].sort();
      return hours.map((h) => ({
        key: h, title: `${h}:00`, tasks: tasks.filter((t) => t.time.startsWith(h)),
        sub: Number(h) === nowH ? 'maintenant' : Number(h) < nowH ? 'passé' : '',
      }));
    }
    const rooms = [...new Map(tasks.map((t) => [t.patient.code, t.patient])).values()].sort((a, b) => a.room.localeCompare(b.room));
    return rooms.map((p) => ({ key: p.code, title: `${p.room} · ${p.nom_complet}`, sub: '', tasks: tasks.filter((t) => t.patient.code === p.code) }));
  });

  constructor() {
    // Le soin touché est ramené en vue quand la liste est affichée.
    effect(() => {
      const id = this.focus();
      if (id !== null && this.store.tasks().length) setTimeout(() => document.getElementById('soin-' + id)?.scrollIntoView({ block: 'center' }));
    });
    void this.store.loadTasks();
    const timer = setInterval(() => void this.store.loadTasks(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** Toucher la carte (hors boutons et liens) ouvre l'écran du patient avec ce soin. */
  protected openPatient(t: NurseTask, event: Event): void {
    if (this.patient() || (event.target as HTMLElement).closest('button, a, .patient-link')) return;
    void this.router.navigate(['/infirmier/patient', t.patient.code], { queryParams: { soin: t.id } });
  }

  protected barColor(t: NurseTask): string {
    if (t.status !== 'À faire') return 'var(--color-border)';
    return t.late_minutes >= 60 ? 'var(--color-danger)' : t.late_minutes > 0 ? 'var(--color-warning)' : 'var(--color-accent)';
  }

  protected info(t: NurseTask): string {
    if (t.status === 'Reporté') return `à ${t.rescheduled_to} · ${t.reason}`;
    if (t.status === 'Non fait') return t.reason ?? '';
    return `à ${t.at} · ${t.by}`;
  }

  protected async done(t: NurseTask): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.markDone(t);
    this.busy.set(false);
  }

  protected open(t: NurseTask, kind: 'non' | 'rep'): void {
    this.reason.set(null);
    this.detail.set('');
    this.delay.set(60);
    this.sheet.set({ task: t, kind });
  }

  protected async confirm(): Promise<void> {
    const s = this.sheet();
    const reason = this.reason();
    if (!s || !reason || this.busy()) return;
    this.busy.set(true);
    const ok = s.kind === 'rep'
      ? await this.store.postpone(s.task, reason, this.detail().trim(), this.delay())
      : await this.store.markNotDone(s.task, reason, this.detail().trim());
    this.busy.set(false);
    if (ok) this.sheet.set(null);
  }

  protected delayLabel(d: number): string {
    return d < 60 ? `${d} min` : `${d / 60} h`;
  }
}
