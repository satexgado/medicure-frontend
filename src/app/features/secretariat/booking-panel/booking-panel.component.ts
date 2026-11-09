import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, of, switchMap } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { addDays, dayLong, dayShort, isoWeekday, localToday } from '../../../core/utils/time.util';
import { Patient } from '../../patients/data/patient.model';
import { PatientsService } from '../../patients/data/patients.service';
import {
  AgendaOptions, Appointment, Availability, PatientRef, Practitioner,
} from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { isLocked, statusClass } from '../data/appointment.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const toRef = (p: Patient): PatientRef => ({ code: p.code, nom_complet: p.nom_complet, age: p.age, telephone: p.telephone, compte_portail: p.compte_portail });

/** Panneau latéral : nouveau rendez-vous, modification d'horaire, détail (avec annulation motivée). */
@Component({
  selector: 'app-booking-panel',
  imports: [PatientLinkDirective, IconComponent, RouterLink],
  templateUrl: './booking-panel.component.html',
  styleUrl: './booking-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingPanelComponent {
  protected readonly panel = inject(BookingPanelService);
  private readonly agenda = inject(AgendaService);
  private readonly patients = inject(PatientsService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // Listes de choix servies par le serveur (vides le temps du chargement).
  private readonly options = signal<AgendaOptions>({ durations: [], types: [], canals: [], cancel_reasons: [] });
  protected readonly types = computed(() => this.options().types);
  protected readonly canals = computed(() => this.options().canals);
  protected readonly durations = computed(() => this.options().durations);
  protected readonly cancelReasons = computed(() => this.options().cancel_reasons);
  protected readonly statusClass = statusClass;
  protected readonly dayLong = dayLong;
  protected readonly dayShort = dayShort;

  // ---- Formulaire ----
  protected readonly editing = signal<Appointment | null>(null);
  protected readonly patient = signal<PatientRef | null>(null);
  protected readonly query = signal('');
  protected readonly results = signal<Patient[]>([]);
  protected readonly practitioners = signal<Practitioner[]>([]);
  protected readonly practitionerId = signal<number | null>(null);
  protected readonly date = signal(localToday());
  protected readonly start = signal<string | null>(null);
  protected readonly duration = signal<number>(15);
  protected readonly type = signal<string>('');
  protected readonly canal = signal<string>('');
  protected readonly motif = signal('');
  protected readonly slots = signal<string[]>([]);
  protected readonly conflict = signal<string | null>(null);
  protected readonly saving = signal(false);
  private freedSlotId: number | undefined;
  private presetDate: string | null = null;

  protected readonly isEdit = computed(() => this.editing() !== null);
  protected readonly title = computed(() => (this.isEdit() ? "Modifier l'horaire" : 'Nouveau rendez-vous'));
  protected readonly doctor = computed(() => this.practitioners().find((p) => p.id === this.practitionerId()) ?? null);
  protected readonly ok = computed(() => !!this.patient() && !!this.start() && !this.conflict() && !this.saving());
  protected readonly firstFree = computed(() => (this.slots().length ? `${dayShort(this.date())} à ${this.slots()[0]}` : ''));
  protected readonly summary = computed(() => `${dayShort(this.date())} · ${this.start() ?? '--:--'} · ${this.doctor()?.short_name ?? ''}`);
  protected readonly notifyText = computed(() => {
    const p = this.patient();
    if (!p) return 'Choisissez un patient.';
    return p.compte_portail ? 'Le patient sera notifié dans son portail.' : 'Pas de compte portail : à confirmer par téléphone.';
  });

  /** Aujourd'hui puis les prochains jours ouverts (lundi à vendredi) ; la date présélectionnée est toujours proposée. */
  protected readonly days = computed(() => {
    const out: string[] = [];
    let d = localToday();
    while (out.length < 5) {
      if (isoWeekday(d) <= 5) out.push(d);
      d = addDays(d, 1);
    }
    const preset = this.presetDate;
    if (preset && !out.includes(preset)) out.unshift(preset);
    if (!out.includes(this.date())) out.unshift(this.date());
    return [...new Set(out)].sort();
  });

  // ---- Détail et annulation ----
  protected readonly detail = computed(() => {
    const s = this.panel.state();
    return s?.mode === 'detail' ? s.appointment : null;
  });
  protected readonly cancelReason = signal<string | null>(null);

  constructor() {
    this.agenda.options().subscribe((o) => {
      this.options.set(o);
      // Valeurs par défaut : le premier choix du serveur (sauf si l'on modifie un rendez-vous existant).
      if (!this.type()) this.type.set(o.types[0] ?? '');
      if (!this.canal()) this.canal.set(o.canals[0] ?? '');
    });
    this.agenda.practitioners().subscribe((list) => {
      this.practitioners.set(list);
      if (this.practitionerId() === null && list.length) {
        this.practitionerId.set(list[0].id);
        if (!this.editing()) this.duration.set(list[0].slot_minutes);
      }
    });

    // Ouverture du panneau : on (ré)initialise le formulaire.
    effect(() => {
      const s = this.panel.state();
      untracked(() => {
        if (s?.mode === 'form') this.initForm(s.editing, s.preset);
      });
    });

    // Recherche de patient (4 résultats, comme la maquette), différée pour ne pas saturer le serveur.
    toObservable(this.query)
      .pipe(
        debounceTime(200),
        switchMap((q) => this.patients.search(q, 1, 4).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((r) => r && this.results.set(r.data));

    // Créneaux libres et conflit de l'heure choisie : toujours calculés par le serveur.
    const params = computed(() => ({
      p: this.practitionerId(), d: this.date(), dur: this.duration(), t: this.start(), x: this.editing()?.id ?? null,
    }));
    toObservable(params)
      .pipe(
        switchMap((q) =>
          q.p === null ? of(null) : this.agenda.availability(q.p, q.d, q.dur, q.t ?? undefined, q.x ?? undefined).pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((a) => this.applyAvailability(a));
  }

  protected close(): void {
    this.panel.close();
  }

  protected pickPatient(p: Patient): void {
    this.patient.set(toRef(p));
  }

  protected clearPatient(): void {
    this.patient.set(null);
  }

  protected setDoctor(id: number): void {
    this.practitionerId.set(id);
    this.start.set(null); // recalculé : premier créneau libre de ce médecin
    if (!this.editing()) this.duration.set(this.practitioners().find((p) => p.id === id)?.slot_minutes ?? 15);
  }

  protected setDay(d: string): void {
    this.date.set(d);
    this.start.set(null);
  }

  protected setDuration(v: number): void {
    this.duration.set(v);
  }

  protected setQuery(value: string): void {
    this.query.set(value);
  }

  protected confirm(): void {
    const p = this.patient();
    const doctor = this.practitionerId();
    const start = this.start();
    if (!this.ok() || !p || doctor === null || start === null) return;

    this.saving.set(true);
    const editing = this.editing();
    const request = editing
      ? this.agenda.reschedule(editing.id, { practitioner_id: doctor, date: this.date(), time: start, duration: this.duration() })
      : this.agenda.book({
          patient: p.code, practitioner_id: doctor, date: this.date(), time: start, duration: this.duration(),
          type: this.type(), canal: this.canal(), motif: this.motif().trim(), freed_slot_id: this.freedSlotId,
        });

    request.subscribe({
      next: () => {
        this.saving.set(false);
        const outcome = p.compte_portail ? 'Notification envoyée au portail.' : 'À confirmer par téléphone.';
        this.toast.success(`${editing ? 'Horaire modifié' : 'RDV confirmé'} : ${p.nom_complet}, ${dayShort(this.date())} à ${start}. ${outcome}`);
        this.panel.close();
        this.panel.changed();
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        this.conflict.set(e.error?.message ?? "L'enregistrement n'a pas abouti.");
      },
    });
  }

  // ---- Détail ----
  protected locked(a: Appointment): boolean {
    return isLocked(a);
  }

  protected askCancel(a: Appointment): void {
    this.cancelReason.set(null);
    this.panel.askCancel(a);
  }

  protected edit(a: Appointment): void {
    this.panel.edit(a);
  }

  protected cancelNotice(a: Appointment): string {
    return a.patient.compte_portail
      ? 'Le patient sera notifié dans son portail.'
      : 'Sans compte portail : ajouté à la liste « À prévenir par téléphone ».';
  }

  protected confirmCancel(a: Appointment): void {
    const reason = this.cancelReason();
    if (!reason || this.saving()) return;
    this.saving.set(true);
    this.agenda.cancel(a.id, reason).subscribe({
      next: () => {
        this.saving.set(false);
        this.panel.close();
        this.panel.changed();
        this.toast.success("RDV annulé. Créneau libéré proposé à la liste d'attente.", {
          label: 'Voir',
          run: () => void this.router.navigate(['/secretariat/attente']),
        });
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        this.panel.cancelTarget.set(null);
        this.toast.error(e.error?.message ?? "L'annulation n'a pas abouti.");
      },
    });
  }

  // ---- Interne ----
  private initForm(editing: Appointment | null, preset: { practitionerId?: number; date?: string; start?: string; patient?: PatientRef | null; freedSlotId?: number }): void {
    this.editing.set(editing);
    this.patient.set(editing ? editing.patient : (preset.patient ?? null));
    this.query.set('');
    this.freedSlotId = preset.freedSlotId;
    this.presetDate = preset.date ?? null;
    this.date.set(preset.date ?? localToday());
    this.duration.set(editing?.duration ?? 15);
    this.type.set(editing?.type ?? this.types()[0] ?? '');
    this.canal.set(editing?.canal ?? this.canals()[0] ?? '');
    this.motif.set(editing?.motif ?? '');
    this.conflict.set(null);
    this.slots.set([]);
    this.start.set(preset.start ?? null);
    const known = this.practitioners();
    this.practitionerId.set(preset.practitionerId ?? known[0]?.id ?? null);
    if (!editing) this.duration.set(known.find((p) => p.id === this.practitionerId())?.slot_minutes ?? 15);
  }

  private applyAvailability(a: Availability | null): void {
    if (!a) return;
    this.slots.set(a.slots);
    this.conflict.set(a.conflict ? `Double réservation impossible. ${a.conflict}` : null);

    // Sans heure valide : premier créneau libre (comportement de la maquette).
    const current = this.start();
    if ((current === null || a.conflict) && a.slots.length && !a.slots.includes(current ?? '')) {
      this.start.set(a.slots[0]);
    }
  }
}
