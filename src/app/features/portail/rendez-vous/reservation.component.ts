import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { BookingDay, PortalDoctor, Specialty } from '../data/portal.model';
import { portalDayLong } from '../data/portal-date.util';
import { PortalService } from '../data/portal.service';

type Step = 'specialty' | 'doctor' | 'day' | 'time' | 'confirm';
const ORDER: Step[] = ['specialty', 'doctor', 'day', 'time', 'confirm'];

/**
 * Prise (ou déplacement) d'un rendez-vous : spécialité → médecin → jour → heure → confirmation.
 * Les jours et heures viennent du serveur (créneaux réellement libres) ; la demande attend la confirmation du secrétariat.
 */
@Component({
  selector: 'app-portail-reservation',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      <div class="pt-steps" aria-hidden="true">@for (s of order; track s; let i = $index) { <span [class.pt-steps__on]="i <= index()"></span> }</div>
      @if (index() > 0 && !modifying()) { <button type="button" class="pt-link pt-link--left" (click)="back()"><span class="material-symbols-outlined" aria-hidden="true">arrow_back</span>Étape précédente</button> }
      <h2 class="pt-title">{{ title() }}</h2>

      @switch (step()) {
        @case ('specialty') {
          @for (s of specialties(); track s.name) {
            <button type="button" class="pt-option" (click)="pickSpecialty(s)"><span class="material-symbols-outlined" aria-hidden="true">{{ s.icon }}</span><span><strong>{{ s.name }}</strong></span></button>
          }
          <button type="button" class="pt-option" [disabled]="busy()" (click)="pickFirst()">
            <span class="material-symbols-outlined" aria-hidden="true">bolt</span><span><strong>Premier disponible</strong><small>Médecine générale, le plus tôt possible</small></span>
          </button>
        }
        @case ('doctor') {
          @for (d of doctors(); track d.id) {
            <button type="button" class="pt-option" (click)="pickDoctor(d)"><span class="material-symbols-outlined" aria-hidden="true">person</span><span><strong>{{ d.name }}</strong><small>{{ d.specialty }}</small></span></button>
          }
          @if (doctors().length > 1) {
            <button type="button" class="pt-option" (click)="pickDoctor(doctors()[0])"><span class="material-symbols-outlined" aria-hidden="true">bolt</span><span><strong>Peu importe</strong><small>Le premier disponible</small></span></button>
          }
        }
        @case ('day') {
          @for (d of days(); track d.date) {
            <button type="button" class="pt-option" (click)="pickDay(d)">
              <span class="material-symbols-outlined" aria-hidden="true">calendar_today</span><span><strong>{{ dayLong(d.date) }}</strong><small>{{ d.free }} créneau{{ d.free > 1 ? 'x' : '' }} libre{{ d.free > 1 ? 's' : '' }}</small></span>
            </button>
          } @empty {
            @if (loaded()) { <p class="pt-empty">Aucun créneau libre pour le moment. Appelez le secrétariat au 21 27 00 00.</p> }
          }
        }
        @case ('time') {
          <div class="pt-slots">@for (t of slots(); track t) { <button type="button" class="pt-slot" (click)="pickTime(t)">{{ t }}</button> }</div>
        }
        @default {
          <section class="pt-card pt-card--strong">
            <strong class="pt-card__big">{{ dayLong(date()) }} à {{ time() }}</strong>
            <span>{{ doctor()?.name }} · {{ doctor()?.specialty }}</span>
            <small class="pt-muted">Polyclinique Hèrè, Kati</small>
          </section>
          <p>Le secrétariat confirme votre rendez-vous. Vous recevrez une notification ici.</p>
          <button type="button" class="pt-btn pt-btn--primary" [disabled]="busy()" (click)="confirm()">{{ modifying() ? 'Confirmer le changement' : 'Confirmer ma demande' }}</button>
        }
      }
    </div>
  `,
})
export class PortailReservationComponent {
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  /** Rendez-vous à déplacer (?modifier=ID&medecin=ID) : on repart du choix du jour, même médecin. */
  readonly modifier = input<string>();
  readonly medecin = input<string>();

  protected readonly order = ORDER;
  protected readonly dayLong = portalDayLong;
  protected readonly step = signal<Step>('specialty');
  protected readonly index = computed(() => ORDER.indexOf(this.step()));
  protected readonly specialties = signal<Specialty[]>([]);
  protected readonly doctors = signal<PortalDoctor[]>([]);
  protected readonly days = signal<BookingDay[]>([]);
  protected readonly slots = signal<string[]>([]);
  protected readonly loaded = signal(false);
  protected readonly doctor = signal<PortalDoctor | null>(null);
  protected readonly date = signal('');
  protected readonly time = signal('');
  protected readonly busy = signal(false);
  protected readonly modifying = computed(() => !!this.modifier());
  protected readonly title = computed(() => ({
    specialty: 'Quelle spécialité ?', doctor: 'Quel médecin ?', day: 'Quel jour ?', time: 'Quelle heure ?',
    confirm: this.modifying() ? 'Vérifiez le nouveau créneau' : 'Vérifiez votre demande',
  })[this.step()]);

  constructor() {
    queueMicrotask(() => this.start());
  }

  private start(): void {
    const id = Number(this.medecin());
    if (this.modifier() && id) {
      // Déplacement : on retrouve le médecin parmi ceux de toutes les spécialités, puis on propose ses jours.
      this.portal.specialties().subscribe((specs) => {
        for (const s of specs) {
          this.portal.doctors(s.name).subscribe((list) => {
            const found = list.find((d) => d.id === id);
            if (found && !this.doctor()) {
              this.doctor.set(found);
              this.loadDays();
            }
          });
        }
      });
      return;
    }
    this.portal.specialties().subscribe((s) => this.specialties.set(s));
  }

  protected pickSpecialty(s: Specialty): void {
    this.portal.doctors(s.name).subscribe((list) => {
      this.doctors.set(list);
      this.step.set('doctor');
    });
  }

  protected pickFirst(): void {
    this.busy.set(true);
    this.portal.firstAvailable().subscribe({
      next: (f) => {
        this.busy.set(false);
        this.doctor.set(f.practitioner);
        this.date.set(f.date);
        this.time.set(f.time);
        this.step.set('confirm');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected pickDoctor(d: PortalDoctor): void {
    this.doctor.set(d);
    this.loadDays();
  }

  private loadDays(): void {
    this.loaded.set(false);
    this.step.set('day');
    this.portal.days(this.doctor()!.id).subscribe({ next: (d) => { this.days.set(d); this.loaded.set(true); }, error: () => this.loaded.set(true) });
  }

  protected pickDay(d: BookingDay): void {
    this.date.set(d.date);
    this.portal.slots(this.doctor()!.id, d.date).subscribe((s) => {
      this.slots.set(s);
      this.step.set('time');
    });
  }

  protected pickTime(t: string): void {
    this.time.set(t);
    this.step.set('confirm');
  }

  protected back(): void {
    const i = this.index();
    // Après « Premier disponible », l'étape précédente est le choix de la spécialité.
    this.step.set(ORDER[Math.max(0, i - 1)]);
  }

  protected confirm(): void {
    const d = this.doctor();
    if (!d || this.busy()) return;
    this.busy.set(true);
    const call = this.modifier() ? this.portal.reschedule(Number(this.modifier()), this.date(), this.time()) : this.portal.book(d.id, this.date(), this.time());
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success('Demande envoyée. Le secrétariat va la confirmer.');
        void this.router.navigate(['/portail/rdv']);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
        // Le créneau vient d'être pris par quelqu'un d'autre : on repropose les heures libres.
        if (this.step() === 'confirm' && this.doctor()) this.pickDay({ date: this.date(), free: 0 });
      },
    });
  }
}
