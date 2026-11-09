import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { addDays, dayLong, dayShort, fromMinutes, localToday, toMinutes, weekStart } from '../../../core/utils/time.util';
import { AgendaResponse, Appointment, Practitioner, ScheduleBlock } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { isLocked, notifyOutcome, statusTone } from '../data/appointment.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Hauteur d'une case de 15 minutes (px), identique à la maquette. */
const ROW = 30;

interface Column {
  key: string;
  title: string;
  sub: string;
  date: string;
  practitionerId: number;
  isToday: boolean;
  cells: { start: string }[];
  blocks: { label: string; top: number; height: number }[];
  items: { appointment: Appointment; top: number; height: number }[];
  nowTop: number | null;
}

/** Écran « Agenda » : grille par médecin (jour) ou par jour (semaine), réservation par clic, déplacement par glisser-déposer. */
@Component({
  imports: [IconComponent],
  selector: 'app-agenda',
  templateUrl: './agenda.component.html',
  styleUrl: './agenda.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaComponent {
  private readonly agenda = inject(AgendaService);
  private readonly panel = inject(BookingPanelService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);

  protected readonly Permission = Permission;
  protected readonly ROW = ROW;
  protected readonly statusTone = statusTone;

  protected readonly view = signal<'jour' | 'semaine'>('jour');
  protected readonly doctorFilter = signal<number | 'all'>('all');
  protected readonly weekDoctor = signal<number | null>(null);
  protected readonly practitioners = signal<Practitioner[]>([]);
  protected readonly data = signal<AgendaResponse | null>(null);
  protected readonly failed = signal(false);
  private dragged: Appointment | null = null;

  private readonly today = computed(() => this.data()?.now.date ?? localToday());
  protected readonly subtitle = computed(() => {
    if (this.view() === 'jour') return dayLong(this.today());
    const start = weekStart(this.today());
    const doc = this.practitioners().find((p) => p.id === this.weekDoctor());
    return `Semaine du ${dayShort(start).slice(4)} au ${dayShort(addDays(start, 4)).slice(4)}/${addDays(start, 4).slice(0, 4)}${doc ? ' · ' + doc.name : ''}`;
  });

  private readonly openMin = computed(() => toMinutes(this.data()?.hours.start ?? '08:00'));
  private readonly closeMin = computed(() => toMinutes(this.data()?.hours.end ?? '13:00'));
  private readonly step = computed(() => this.data()?.step ?? 15);
  protected readonly gridHeight = computed(() => ((this.closeMin() - this.openMin()) / this.step()) * ROW);
  protected readonly hourLabels = computed(() => {
    const out: string[] = [];
    for (let m = this.openMin(); m < this.closeMin(); m += 30) out.push(fromMinutes(m));
    return out;
  });

  protected readonly columns = computed<Column[]>(() => {
    const d = this.data();
    if (!d) return [];
    const today = d.now.date;
    const nowMin = toMinutes(d.now.time);
    const shown = this.view() === 'jour'
      ? this.practitioners().filter((p) => this.doctorFilter() === 'all' || p.id === this.doctorFilter())
          .map((p) => ({ key: `p${p.id}`, title: p.name, sub: p.specialty, date: today, doctor: p.id }))
      : Array.from({ length: 5 }, (_, i) => addDays(weekStart(today), i))
          .map((date) => ({ key: date, title: dayShort(date), sub: date === today ? "Aujourd'hui" : '', date, doctor: this.weekDoctor() ?? 0 }));

    return shown.map((c) => {
      const appts = d.appointments.filter((a) => a.practitioner.id === c.doctor && a.date === c.date);
      const blocks = d.blocks.filter((b) => b.practitioner_id === c.doctor && b.date === c.date);
      const rows = (this.closeMin() - this.openMin()) / this.step();
      const top = (min: number) => ((min - this.openMin()) / this.step()) * ROW;
      return {
        key: c.key, title: c.title, sub: c.sub, date: c.date, practitionerId: c.doctor, isToday: c.date === today,
        cells: Array.from({ length: rows }, (_, i) => ({ start: fromMinutes(this.openMin() + i * this.step()) })),
        blocks: blocks.map((b) => ({ label: b.label, top: top(toMinutes(b.start)), height: top(toMinutes(b.end)) - top(toMinutes(b.start)) })),
        items: appts.map((a) => ({ appointment: a, top: top(toMinutes(a.start)) + 1, height: (a.duration / this.step()) * ROW - 2 })),
        nowTop: c.date === today && nowMin >= this.openMin() && nowMin <= this.closeMin() ? top(nowMin) : null,
      };
    });
  });

  protected readonly selectedId = computed(() => {
    const s = this.panel.state();
    return s?.mode === 'detail' ? s.appointment.id : null;
  });

  constructor() {
    this.agenda.practitioners().subscribe((list) => {
      this.practitioners.set(list);
      if (this.weekDoctor() === null && list.length) this.weekDoctor.set(list[0].id);
    });

    effect(() => {
      this.panel.version();
      const view = this.view();
      const doctor = this.weekDoctor();
      untracked(() => this.load(view, doctor));
    });
  }

  protected selectView(v: 'jour' | 'semaine'): void {
    this.view.set(v);
  }

  protected newAppointment(): void {
    const doctor = this.view() === 'semaine' ? this.weekDoctor() : this.doctorFilter();
    this.panel.openNew({ practitionerId: typeof doctor === 'number' ? doctor : undefined });
  }

  protected clickCell(col: Column, start: string): void {
    if (!this.auth.hasPermission(Permission.AgendaCreer) || this.busy(col, toMinutes(start), this.step())) return;
    this.panel.openNew({ practitionerId: col.practitionerId, date: col.date, start });
  }

  protected openDetail(a: Appointment): void {
    this.panel.openDetail(a);
  }

  protected draggable(a: Appointment): boolean {
    return this.auth.hasPermission(Permission.AgendaModifier) && !isLocked(a);
  }

  protected dragStart(event: DragEvent, a: Appointment): void {
    this.dragged = a;
    event.dataTransfer?.setData('text/plain', String(a.id));
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  protected allowDrop(event: DragEvent): void {
    event.preventDefault();
  }

  protected drop(event: DragEvent, col: Column, start: string): void {
    event.preventDefault();
    const a = this.dragged;
    this.dragged = null;
    if (!a || (a.practitioner.id === col.practitionerId && a.date === col.date && a.start === start)) return;

    this.agenda.reschedule(a.id, {
      practitioner_id: col.practitionerId, date: col.date, time: start, duration: a.duration, reason: "Réorganisation de l'agenda",
    }).subscribe({
      next: (moved) => {
        this.toast.success(`RDV déplacé : ${dayShort(col.date)} à ${start}. ${notifyOutcome(moved)}`);
        this.panel.changed();
      },
      error: (e: HttpErrorResponse) => this.toast.error(`Déplacement impossible. ${e.error?.message ?? ''}`.trim()),
    });
  }

  /** Aide visuelle uniquement : le serveur reste seul juge d'une réservation. */
  private busy(col: Column, startMin: number, duration: number): boolean {
    const end = startMin + duration;
    const d = this.data();
    if (!d) return true;
    const nowMin = toMinutes(d.now.time);
    if (col.date < d.now.date || (col.date === d.now.date && startMin < nowMin)) return true;
    if (end > this.closeMin()) return true;
    const overlaps = (s: string, e: string) => startMin < toMinutes(e) && toMinutes(s) < end;
    return col.items.some((i) => overlaps(i.appointment.start, i.appointment.end)) || this.blocksOf(col).some((b) => overlaps(b.start, b.end));
  }

  private blocksOf(col: Column): ScheduleBlock[] {
    return (this.data()?.blocks ?? []).filter((b) => b.practitioner_id === col.practitionerId && b.date === col.date);
  }

  private load(view: 'jour' | 'semaine', doctor: number | null): void {
    const today = localToday();
    const [from, to] = view === 'jour' ? [today, today] : [weekStart(today), addDays(weekStart(today), 4)];
    if (view === 'semaine' && doctor === null) return; // médecins pas encore chargés
    this.agenda.agenda(from, to, view === 'semaine' ? (doctor ?? undefined) : undefined).subscribe({
      next: (r) => {
        this.data.set(r);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }
}
