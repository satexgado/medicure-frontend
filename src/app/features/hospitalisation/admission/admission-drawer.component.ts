import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PatientSummaryService } from '../../../shared/patient-drawer/patient-summary.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { Admissible, HospitalPlan, PlanBed } from '../data/hospital.model';
import { HospitalService } from '../data/hospital.service';

/**
 * Tiroir d'admission, partagé par le plan des lits (lit libre touché) et la visite d'urgences (orientation « Hospitalisation », déjà rempli).
 * Le lit se change sans fermer (lits libres du service) ; le patient d'une visite est verrouillé ; les allergies du dossier s'affichent dès que
 * le patient est connu ; la phrase sous le bouton dit ce qui manque. Règles inchangées côté serveur (`POST /hospital/admissions`).
 */
@Component({
  selector: 'app-admission-drawer',
  imports: [IconComponent],
  template: `
    <aside class="adm-drawer" role="dialog" aria-modal="true" aria-label="Admission">
      <div class="adm-drawer__head">
        <div class="hp-title"><strong>Admission</strong><span class="adm-muted">{{ bed().room }} · lit {{ bed().code }}</span></div>
        <button type="button" class="btn btn--ghost" (click)="closed.emit()"><mc-icon name="close" aria-hidden="true"></mc-icon>Fermer</button>
      </div>
      <div class="adm-drawer__body">
        @if (origin()) { <p class="notice" role="note"><mc-icon name="info" aria-hidden="true"></mc-icon><span><strong>Depuis les urgences</strong> · {{ origin() }}. Patient, motif et médecin repris de la visite ; chacun reste modifiable sauf le patient.</span></p> }

        <div class="hp-field">
          <span>Patient</span>
          @if (patient(); as pt) {
            <div class="hp-picked"><span><strong>{{ pt.name }}</strong><small class="adm-muted"> {{ pt.code }}@if (pt.age !== null) { · {{ pt.age }} ans }</small></span>
              @if (locked()) { <small class="adm-muted">verrouillé par la {{ origin() ? 'visite' : 'réservation' }}</small> }
              @else { <button type="button" class="btn btn--ghost" (click)="patient.set(null)">Changer</button> }</div>
            @if (allergies().length) { <p class="notice notice--danger" role="alert"><mc-icon name="allergy" aria-hidden="true"></mc-icon>Allergies : {{ allergies().join(', ') }}</p> }
          } @else {
            <input class="adm-input" placeholder="Nom, prénom ou identifiant" aria-label="Rechercher le patient" (input)="search($any($event.target).value)" />
            @for (f of found(); track f.code) {
              <button type="button" class="hp-pat" (click)="pick(f)"><strong>{{ f.name }}</strong><small class="adm-muted">{{ f.age ?? '?' }} ans · {{ f.code }}</small></button>
            }
          }
        </div>

        <div class="hp-field"><span>Lit</span>
          <div class="chips" role="group" aria-label="Lit">
            @for (b of beds(); track b.id) { <button type="button" class="chip chip--sm" [class.chip--on]="bed().id === b.id" [attr.aria-pressed]="bed().id === b.id" (click)="bed.set(b)">{{ b.code }} · {{ b.room }}</button> }
          </div></div>

        <label class="adm-field"><span>Motif d'hospitalisation</span>
          <input class="adm-input" placeholder="Ex. Paludisme grave" [value]="motif()" (input)="motif.set($any($event.target).value)" /></label>
        <div class="hp-field"><span>Médecin responsable</span>
          <div class="chips">@for (d of doctors(); track d.id) { <button type="button" class="chip chip--sm" [class.chip--on]="doctorId() === d.id" (click)="doctorId.set(d.id)">{{ d.name }}</button> }</div></div>
        <div class="hp-field"><span>Sortie prévue</span>
          <div class="chips">@for (n of expectedDays(); track n) { <button type="button" class="chip chip--grow" [class.chip--on]="days() === n" (click)="days.set(n)">{{ n }} jours</button> }</div></div>
        <label class="adm-field"><span>Avance demandée (FCFA)</span>
          <input class="adm-input" inputmode="numeric" [value]="advance()" (input)="advance.set($any($event.target).value)" />
          <small class="adm-muted">Notée au séjour et déduite de la facture de sortie ; l'admission ne dépend pas du paiement en cas d'urgence.</small></label>
      </div>
      <div class="adm-drawer__foot">
        <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!canConfirm()" [disabled]="!canConfirm()" (click)="confirm()">Admettre en {{ bed().code }}</button>
        <small class="adm-muted hp-hint">{{ hint() }}</small>
      </div>
    </aside>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdmissionDrawerComponent {
  /** Lit choisi à l'ouverture. */
  readonly initialBed = input.required<PlanBed>();
  /** Lits proposés dans le tiroir (libres du service, plus le lit touché). */
  readonly candidates = input.required<PlanBed[]>();
  readonly doctors = input.required<{ id: number; name: string }[]>();
  readonly expectedDays = input<number[]>([3, 5, 7, 10]);
  readonly initialPatient = input<Admissible | null>(null);
  /** Patient imposé (visite d'urgences, lit réservé) : pas de « Changer ». */
  readonly locked = input(false);
  readonly initialMotif = input('');
  readonly initialDoctorId = input<number | null>(null);
  /** Allergies déjà connues (visite) ; sinon lues dans la fiche rapide quand le droit le permet. */
  readonly knownAllergies = input<string[] | null>(null);
  /** Texte du bandeau « Depuis les urgences » (ex. « visite URG-1111-0007 »). */
  readonly origin = input<string | null>(null);

  readonly closed = output<void>();
  readonly admitted = output<{ plan: HospitalPlan; stayId: number }>();

  private readonly api = inject(HospitalService);
  private readonly summary = inject(PatientSummaryService);
  private readonly toast = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly bed = signal<PlanBed>(null as unknown as PlanBed);
  protected readonly patient = signal<Admissible | null>(null);
  protected readonly motif = signal('');
  protected readonly doctorId = signal<number | null>(null);
  protected readonly days = signal(3);
  protected readonly advance = signal('50000');
  protected readonly found = signal<Admissible[]>([]);
  protected readonly busy = signal(false);
  private readonly fetched = signal<string[]>([]);

  protected readonly beds = computed(() => {
    const list = this.candidates();
    return list.some((b) => b.id === this.initialBed().id) ? list : [this.initialBed(), ...list];
  });
  protected readonly allergies = computed(() => this.knownAllergies() ?? this.fetched());
  protected readonly missing = computed(() => {
    const out: string[] = [];
    if (!this.patient()) out.push('le patient');
    if (this.motif().trim().length < 3) out.push('le motif');
    if (this.doctorId() === null) out.push('le médecin responsable');
    return out;
  });
  protected readonly canConfirm = computed(() => this.missing().length === 0 && !this.busy());
  protected readonly hint = computed(() => (this.missing().length ? `Il manque : ${this.missing().join(', ')}.` : 'Prêt à admettre. Le lit passe en « occupé ».'));

  constructor() {
    effect(() => {
      // Valeurs de départ, relues quand le parent change de patient ou de visite.
      const b = this.initialBed();
      const p = this.initialPatient();
      untracked(() => {
        this.bed.set(b);
        this.patient.set(p);
        this.motif.set(this.initialMotif() || (p ? 'Bilan programmé' : ''));
        this.doctorId.set(this.initialDoctorId() ?? this.doctors()[0]?.id ?? null);
        this.days.set(this.expectedDays().includes(3) ? 3 : (this.expectedDays()[0] ?? 3));
      });
    });
    // Allergies du dossier : lues dans la fiche rapide (section `clinique` présente seulement avec le droit médical).
    effect(() => {
      const code = this.patient()?.code;
      untracked(() => {
        this.fetched.set([]);
        if (!code || this.knownAllergies() !== null) return;
        this.summary.get(code).subscribe({ next: (s) => this.fetched.set(s.clinique?.allergies.map((a) => a.substance) ?? []), error: () => undefined });
      });
    });
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.adm-drawer .btn')?.focus());
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') this.closed.emit();
    };
    document.addEventListener('keydown', onKey);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(this.timer);
    });
  }

  /** Recherche d'un patient à admettre, après une courte pause de saisie. */
  protected search(value: string): void {
    clearTimeout(this.timer);
    if (value.trim().length < 2) return this.found.set([]);
    this.timer = setTimeout(() => this.api.admissible(value.trim()).subscribe({ next: (l) => this.found.set(l), error: () => this.found.set([]) }), 300);
  }

  protected pick(p: Admissible): void {
    this.patient.set(p);
    this.found.set([]);
  }

  protected confirm(): void {
    const pt = this.patient();
    const doctor = this.doctorId();
    if (!pt || doctor === null || !this.canConfirm()) return;
    this.busy.set(true);
    const amount = toAmount(this.advance());
    this.api.admit({ bed_id: this.bed().id, patient: pt.code, motif: this.motif().trim(), practitioner_id: doctor, expected_days: this.days(), advance: amount }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(`Admission enregistrée. Avance de ${fcfa(amount)} notée au dossier de séjour.`);
        this.admitted.emit({ plan: r.plan, stayId: r.stay.id });
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
