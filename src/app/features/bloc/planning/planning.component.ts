import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { BlocOptions, PatientHit, Planning, PlanningItem, SURGERY_TONE, ScheduleBody, SlotRoom } from '../data/bloc.model';
import { BlocService } from '../data/bloc.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Draft {
  patient: PatientHit | null;
  label: string;
  surgeonId: number | null;
  anesthesia: string;
  anesthetistId: number | null;
  equipment: string;
  date: string;
  duration: number;
  slot: { roomId: number; time: string } | null;
}

const HOUR_PX = 56;

/** Date locale au format AAAA-MM-JJ (jamais via toISOString, qui décale d'un jour selon le fuseau). */
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Planning des salles : vue jour (grille horaire par salle) ou semaine, légende des statuts, programmation dans un tiroir avec créneaux libres. */
@Component({
  imports: [IconComponent],
  selector: 'app-bloc-planning',
  templateUrl: './planning.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanningComponent {
  private readonly api = inject(BlocService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly tone = SURGERY_TONE;
  protected readonly hourPx = HOUR_PX;
  protected readonly options = signal<BlocOptions | null>(null);
  protected readonly plan = signal<Planning | null>(null);
  protected readonly view = signal<'day' | 'week'>('day');
  protected readonly date = signal(isoDay(new Date()));
  protected readonly draft = signal<Draft | null>(null);
  protected readonly found = signal<PatientHit[]>([]);
  protected readonly slots = signal<SlotRoom[] | null>(null);
  protected readonly busy = signal(false);
  private readonly reload = signal(0);
  protected readonly canSchedule = computed(() => this.auth.hasPermission(Permission.BlocCreer));

  protected readonly hours = computed(() => {
    const o = this.options()?.hours;
    if (!o) return [];
    const start = Number(o.start.slice(0, 2));
    const end = Number(o.end.slice(0, 2));
    return Array.from({ length: end - start }, (_, i) => `${String(start + i).padStart(2, '0')}:00`);
  });
  protected readonly rooms = computed(() => (this.plan()?.rooms ?? []).map((r) => ({ ...r, items: (this.plan()?.items ?? []).filter((i) => i.room_id === r.id) })));
  /** Semaine : un jour par ligne, deux colonnes de salle. */
  protected readonly days = computed(() => {
    const p = this.plan();
    if (!p || p.view !== 'week') return [];
    const out: { day: string; label: string; rooms: PlanningItem[][] }[] = [];
    const from = new Date(`${p.from}T12:00:00`);
    for (let i = 0; i < 5; i++) {
      const d = new Date(from);
      d.setDate(from.getDate() + i);
      const day = isoDay(d);
      out.push({
        day,
        label: d.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: '2-digit' }),
        rooms: p.rooms.map((r) => p.items.filter((it) => it.day === day && it.room_id === r.id)),
      });
    }
    return out;
  });
  protected readonly canConfirm = computed(() => {
    const d = this.draft();
    return !!d && !!d.patient && d.label.trim().length >= 3 && d.surgeonId !== null && !!d.slot && !this.busy() && (d.anesthesia === 'Locale' || d.anesthetistId !== null);
  });

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    effect(() => {
      const date = this.date();
      const view = this.view();
      this.reload();
      this.api.planning(date, view).subscribe({ next: (p) => this.plan.set(p), error: (e) => this.toast.error(errorText(e)) });
    });
    // Créneaux libres : recalculés quand la date, la durée ou l'équipe changent.
    effect(() => {
      const d = this.draft();
      if (!d) return;
      const key = `${d.date}|${d.duration}|${d.surgeonId}|${d.anesthetistId}`;
      untracked(() => {
        if (this.slotsKey === key) return;
        this.slotsKey = key;
        this.api.slots(d.date, d.duration, d.surgeonId, d.anesthesia === 'Locale' ? null : d.anesthetistId).subscribe({
          next: (s) => {
            this.slots.set(s);
            const cur = this.draft();
            if (cur?.slot && !s.find((r) => r.room_id === cur.slot!.roomId)?.times.includes(cur.slot.time)) this.edit({ slot: null });
          },
          error: () => this.slots.set([]),
        });
      });
    });
  }

  private slotsKey = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected shift(step: number): void {
    const d = new Date(`${this.date()}T12:00:00`);
    d.setDate(d.getDate() + step * (this.view() === 'week' ? 7 : 1));
    this.date.set(isoDay(d));
  }

  protected today(): void {
    this.date.set(isoDay(new Date()));
  }

  protected top(i: PlanningItem): number {
    return (i.offset / 60) * HOUR_PX + 2;
  }

  protected height(i: PlanningItem): number {
    return (i.duration / 60) * HOUR_PX - 4;
  }

  protected open(i: PlanningItem): void {
    void this.router.navigate(['/bloc/intervention', i.id]);
  }

  // ---- Programmation ----

  protected openDraft(): void {
    // Par défaut, le prochain jour ouvré (le bloc ne programme ni dans le passé ni le week-end).
    const next = new Date();
    next.setDate(next.getDate() + 1);
    while (next.getDay() === 6 || next.getDay() === 0) next.setDate(next.getDate() + 1);
    this.slotsKey = '';
    this.slots.set(null);
    this.found.set([]);
    this.draft.set({ patient: null, label: '', surgeonId: null, anesthesia: 'Générale', anesthetistId: null, equipment: '', date: isoDay(next), duration: 60, slot: null });
  }

  protected edit(patch: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...patch } : d));
  }

  protected search(q: string): void {
    clearTimeout(this.timer);
    if (q.trim().length < 2) {
      this.found.set([]);
      return;
    }
    this.timer = setTimeout(() => this.api.patients(q).subscribe((r) => this.found.set(r)), 250);
  }

  protected pick(p: PatientHit): void {
    this.edit({ patient: p });
    this.found.set([]);
  }

  protected pickSlot(roomId: number, time: string): void {
    this.edit({ slot: { roomId, time } });
  }

  protected confirm(): void {
    const d = this.draft();
    if (!d || !d.patient || !d.slot || d.surgeonId === null || !this.canConfirm()) return;
    const body: ScheduleBody = {
      patient: d.patient.code, label: d.label.trim(), room_id: d.slot.roomId, surgeon_id: d.surgeonId, anesthetist_id: d.anesthesia === 'Locale' ? null : d.anesthetistId,
      anesthesia_type: d.anesthesia, equipment: d.equipment.trim() || null, starts_at: `${d.date} ${d.slot.time}`, duration_minutes: d.duration,
    };
    this.busy.set(true);
    this.api.schedule(body).subscribe({
      next: (s) => {
        this.busy.set(false);
        this.draft.set(null);
        this.date.set(s.day);
        this.reload.update((n) => n + 1);
        this.toast.success(`Intervention programmée : ${s.room}, ${s.date} ${s.time.slice(0, 5)}.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
