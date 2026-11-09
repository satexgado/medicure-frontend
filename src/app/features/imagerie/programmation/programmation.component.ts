import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { IMAGING_TONE, ImagingOptions, ImagingRequestView } from '../data/imaging.model';
import { ImagingService } from '../data/imaging.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Date locale AAAA-MM-JJ (jamais via toISOString, qui décale d'un jour selon le fuseau). */
function isoDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Programmation : l'examen impose l'appareil (le scanner n'est pas équipé), créneaux libres du jour, préparation du patient. */
@Component({
  selector: 'app-img-programmation',
  imports: [PatientLinkDirective, IconComponent, RouterLink, ConfirmModalComponent],
  template: `
    <div class="page">
      <a class="bl-back" routerLink="/imagerie/demandes"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Demandes</a>
      @if (req(); as r) {
        <header class="bl-head">
          <div class="bl-head__id"><strong class="bl-head__name" [mcPatient]="r.patient_code">{{ r.patient }}</strong><span class="adm-muted">{{ r.sub }}</span></div>
          <div class="bl-head__what"><span>{{ r.exam }}@if (r.urgent) { <span class="img-urgent">URGENT</span> }</span><small class="adm-muted">Prescrit par {{ r.prescriber ?? '—' }} · {{ r.clinical ?? 'sans renseignement clinique' }}</small></div>
          <span class="img-status" [style.background]="tone[r.status].bg" [style.color]="tone[r.status].fg">{{ r.status }}</span>
        </header>
        <h1 class="page__title">{{ r.status === 'Programmé' ? 'Reprogrammer l’examen' : 'Programmer l’examen' }}</h1>
        @if (r.status === 'Programmé') { <p class="adm-muted">Actuellement : {{ r.slot }}. Choisissez un nouveau créneau, ou annulez l'examen.</p> }
        <section class="bl-stack" aria-label="Appareil">
          <strong>Appareil</strong>
          <div class="img-devices">
            @for (d of options()?.devices; track d.code) {
              <div class="img-device" [class.img-device--on]="d.code === r.device" [class.img-device--off]="!d.equipped" [attr.aria-current]="d.code === r.device"><strong>{{ d.name }}</strong><small class="adm-muted">{{ d.sub }}</small></div>
            }
          </div>
          @if (!equipped()) { <div class="bl-note bl-note--warn" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon>Cet examen exige un appareil non équipé : orientez le patient vers un centre externe.</div> }
        </section>
        @if (equipped()) {
          <section class="bl-stack" aria-label="Créneau">
            <label class="adm-field img-date"><span>Jour</span><input class="adm-input" type="date" [value]="date()" (change)="setDate($any($event.target).value)" /></label>
            <strong>Créneau</strong>
            <div class="chips">
              @for (t of times(); track t) { <button type="button" class="chip" [class.chip--on]="slot() === t" [attr.aria-pressed]="slot() === t" (click)="slot.set(t)">{{ t }}</button> }
              @empty { <span class="adm-muted">Aucun créneau libre ce jour-là : choisissez un autre jour ouvré.</span> }
            </div>
          </section>
          <label class="adm-field"><span>Préparation du patient</span><textarea class="adm-input" rows="3" [value]="prep()" (input)="prep.set($any($event.target).value)"></textarea>
            <small class="adm-muted">Remise au patient à l'accueil ; la notification du portail n'en contient jamais le texte.</small></label>
          <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!slot()" [disabled]="!slot() || busy()" (click)="confirm()">{{ r.status === 'Programmé' ? 'Reprogrammer' : 'Programmer' }}</button>
        }
        <button type="button" class="btn btn--danger" [disabled]="busy()" (click)="cancelling.set(true)">Annuler l'examen</button>
      }
    </div>
    @if (cancelling()) {
      <app-confirm-modal title="Annuler cet examen ?" confirmLabel="Annuler l'examen" cancelLabel="Retour" [busy]="reason().trim().length < 3 || busy()" (confirmed)="cancelExam()" (cancelled)="cancelling.set(false)">
        <label class="adm-field"><span>Motif (obligatoire)</span><input class="adm-input" [value]="reason()" (input)="reason.set($any($event.target).value)" /></label>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgrammationComponent {
  /** Identifiant de la demande (paramètre de route). */
  readonly id = input.required<string>();

  private readonly api = inject(ImagingService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly tone = IMAGING_TONE;
  protected readonly req = signal<ImagingRequestView | null>(null);
  protected readonly options = signal<ImagingOptions | null>(null);
  protected readonly date = signal(this.firstDay());
  protected readonly times = signal<string[]>([]);
  protected readonly slot = signal<string | null>(null);
  protected readonly prep = signal('');
  protected readonly busy = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly reason = signal('');
  protected readonly equipped = computed(() => !!this.options()?.devices.find((d) => d.code === this.req()?.device)?.equipped);

  private touched = false;
  private advanced = 0;

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    effect(() => {
      this.api.show(Number(this.id())).subscribe({
        next: (r) => {
          if (r.status !== 'Demandé' && r.status !== 'Programmé') void this.router.navigate(['/imagerie/demandes']);
          this.req.set(r);
        },
        error: () => void this.router.navigate(['/imagerie/demandes']),
      });
    });
    effect(() => {
      const r = this.req();
      const date = this.date();
      if (!r || !this.equipped()) return;
      this.slot.set(null);
      this.api.slots(r.id, date).subscribe({
        next: (s) => {
          this.times.set(s.times);
          // Rien de libre aujourd'hui (journée finie, jour plein) : on passe seul au prochain jour ouvré, une semaine au plus.
          if (!s.times.length && !this.touched && this.advanced < 7) {
            this.advanced++;
            const d = new Date(`${date}T12:00:00`);
            d.setDate(d.getDate() + 1);
            while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
            this.date.set(isoDay(d));
          }
        },
        error: () => this.times.set([]),
      });
    });
    effect(() => {
      const r = this.req();
      const o = this.options();
      if (r && o && !this.prep()) this.prep.set(o.preparations[r.device] ?? '');
    });
  }

  /** Premier jour ouvré à partir d'aujourd'hui. */
  private firstDay(): string {
    const d = new Date();
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return isoDay(d);
  }

  protected setDate(v: string): void {
    this.touched = true;
    if (v) this.date.set(v);
  }

  protected cancelExam(): void {
    const r = this.req();
    if (!r || this.reason().trim().length < 3 || this.busy()) return;
    this.busy.set(true);
    this.api.cancel(r.id, this.reason().trim()).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(`Examen de ${r.patient} annulé.`);
        void this.router.navigate(['/imagerie/demandes']);
      },
      error: (e) => {
        this.busy.set(false);
        this.cancelling.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected confirm(): void {
    const r = this.req();
    const slot = this.slot();
    if (!r || !slot || this.busy()) return;
    this.busy.set(true);
    const call = r.status === 'Programmé' ? this.api.reschedule(r.id, `${this.date()} ${slot}`, this.prep()) : this.api.schedule(r.id, `${this.date()} ${slot}`, this.prep());
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(`${r.patient} programmé à ${slot}.`);
        void this.router.navigate(['/imagerie/demandes']);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
