import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { ChoicesService } from '../../../../core/services/choices.service';
import { addDays } from '../../../../core/utils/time.util';
import { PlanItem, PlanPayload } from '../../data/medical.model';
import { ConsultationStore } from '../consultation.store';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

const ACT_COLORS: Record<string, string> = {
  Médicament: 'var(--color-accent)', Pansement: 'var(--color-warning-text)', Perfusion: 'var(--color-info-text)', Surveillance: 'var(--color-severe-text)', Prélèvement: 'var(--color-danger-text)', Mobilisation: 'var(--color-offline)', Autre: 'var(--color-text-secondary)',
};
const EVERY = [2, 4, 6, 8, 12];
const DURATIONS = [24, 48, 72];
const RANGES = [24, 72];

type Mode = 'precis' | 'freq' | 'mms';

const MODELS: { label: string; items: (Omit<PlanPayload, 'start_at'> & { start: string })[] }[] = [
  { label: 'Surveillance post-perfusion', items: [{ type: 'Surveillance', detail: 'Point de ponction, TA, FC', mode: 'freq', every_hours: 2, at_time: null, start: '10:00', duration_hours: 12, priority: 'Normale', note: 'retirer si rougeur' }] },
  { label: 'Antibiothérapie IV 72 h', items: [{ type: 'Perfusion', detail: 'Ceftriaxone 1 g IV', mode: 'precis', every_hours: null, at_time: '08:00', start: '08:00', duration_hours: 72, priority: 'Haute', note: '' }] },
  { label: 'Surveillance HTA', items: [{ type: 'Surveillance', detail: 'Tension artérielle', mode: 'mms', every_hours: null, at_time: null, start: '10:00', duration_hours: 72, priority: 'Normale', note: 'prévenir si TA > 16' }] },
];

/** Prochaine occurrence de l'heure HH:MM : aujourd'hui si elle est encore à venir, sinon demain. */
export function nextOccurrence(time: string, now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const [h, m] = time.split(':').map(Number);
  const passed = h * 60 + m < now.getHours() * 60 + now.getMinutes();
  return `${passed ? addDays(today, 1) : today} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Onglet « Plan de soins » : consignes pour les infirmiers, modèles, aperçu des soins générés, arrêt et modification motivés. */
@Component({
  imports: [IconComponent],
  selector: 'app-plan-tab',
  templateUrl: './plan-tab.component.html',
  styleUrl: './plan-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanTabComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  private readonly choices = inject(ChoicesService);
  protected readonly actTypes = computed(() => this.choices.medical().act_types);
  protected readonly everyOptions = EVERY;
  protected readonly durations = DURATIONS;
  protected readonly ranges = RANGES;
  protected readonly models = MODELS;
  protected readonly colorOf = (type: string) => ACT_COLORS[type] ?? 'var(--color-text-secondary)';

  protected readonly type = linkedSignal(() => this.actTypes()[0] ?? '');
  protected readonly detail = signal('');
  protected readonly mode = signal<Mode>('freq');
  protected readonly at = signal('08:00');
  protected readonly every = signal(6);
  protected readonly start = signal(this.nextFullHour());
  protected readonly duration = signal(72);
  protected readonly priority = signal<'Normale' | 'Haute'>('Normale');
  protected readonly note = signal('');

  /** Consigne en cours d'arrêt ou de modification (modale avec motif obligatoire). */
  protected readonly dialog = signal<{ item: PlanItem; kind: 'stop' | 'modify' } | null>(null);
  protected readonly reason = signal('');

  protected readonly plan = computed(() => this.store.data()?.plan);
  protected readonly canAdd = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsCreer) && this.detail().trim().length > 0);
  protected readonly canManage = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsModifier));
  protected readonly canCreate = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.PrescriptionsSoinsCreer));

  private readonly step = computed(() => (this.store.range() === 24 ? 3 : 12));
  protected readonly gridStep = computed(() => (this.step() / this.store.range()) * 100);

  /** Repères de l'axe : « 09:00 », « 12:00 »… à partir de l'heure pleine fournie par le serveur. */
  protected readonly ticks = computed(() => {
    const base = this.plan()?.base;
    if (!base) return [];
    const baseHour = Number(base.slice(11, 13));
    const range = this.store.range();
    const out: { left: number; label: string; bold: boolean }[] = [];
    for (let h = 0; h < range; h += this.step()) {
      const abs = baseHour + h;
      const day = Math.floor(abs / 24);
      out.push({ left: (h / range) * 100, label: `${String(abs % 24).padStart(2, '0')}:00${day ? ` J+${day}` : ''}`, bold: abs % 24 === 0 });
    }
    return out;
  });

  protected readonly summary = computed(() => {
    const plan = this.plan();
    if (!plan) return '';
    const total = plan.items.filter((i) => i.status === 'active').reduce((n, i) => n + i.marks.length, 0);
    const [y, m, d] = plan.base.slice(0, 10).split('-');
    return `${total} soins générés sur les ${plan.range} prochaines heures · à partir de ${plan.base.slice(11, 16)} le ${d}/${m}/${y}`;
  });

  protected markLeft(offset: number): number {
    return (offset / this.store.range()) * 100;
  }

  protected add(): void {
    if (!this.canAdd()) return;
    this.store.addConsigne(this.payload(), () => {
      this.detail.set('');
      this.note.set('');
    });
  }

  protected applyModel(model: (typeof MODELS)[number]): void {
    for (const i of model.items) {
      const { start, ...rest } = i;
      this.store.addConsigne({ ...rest, start_at: nextOccurrence(start) });
    }
    this.toast.success(`Modèle « ${model.label} » ajouté au plan.`);
  }

  protected openDialog(item: PlanItem, kind: 'stop' | 'modify'): void {
    this.reason.set('');
    this.dialog.set({ item, kind });
  }

  protected confirmDialog(): void {
    const d = this.dialog();
    const reason = this.reason().trim();
    if (!d || !reason) return;
    const done = () => this.dialog.set(null);
    if (d.kind === 'stop') this.store.stopConsigne(d.item, reason, done);
    else this.store.modifyConsigne(d.item, reason, done);
  }

  protected dialogTitle(): string {
    return this.dialog()?.kind === 'modify' ? 'Modifier la consigne : fréquence doublée' : 'Arrêter la consigne ?';
  }

  private payload(): PlanPayload {
    const mode = this.mode();
    return {
      type: this.type(), detail: this.detail().trim(), mode,
      every_hours: mode === 'freq' ? this.every() : null, at_time: mode === 'precis' ? this.at() : null,
      start_at: nextOccurrence(this.start()), duration_hours: this.duration(), priority: this.priority(), note: this.note().trim(),
    };
  }

  private nextFullHour(): string {
    return `${String((new Date().getHours() + 1) % 24).padStart(2, '0')}:00`;
  }

  protected durationLabel(h: number): string {
    return h % 24 === 0 ? `${h / 24} j` : `${h} h`;
  }
}
