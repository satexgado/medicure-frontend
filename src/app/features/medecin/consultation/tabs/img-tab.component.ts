import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { errorText } from '../../../../core/utils/http-error.util';
import { ImagingOptions, PrescriberRow } from '../../../imagerie/data/imaging.model';
import { ImagingService } from '../../../imagerie/data/imaging.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { MissingRightComponent } from '../../../../shared/ui/missing-right/missing-right.component';
import { PatientFileStore } from '../../data/patient-file.store';
import { ConsultationStore } from '../consultation.store';

/**
 * Onglet « Imagerie » : demander un examen sans quitter la consultation (catalogue groupé par appareil, renseignements cliniques
 * obligatoires, rappel d'allergie), puis suivre les examens de la patiente. La demande est liée à la consultation ; le tarif est
 * facturé à la réalisation de l'examen, pas à la clôture.
 */
@Component({
  selector: 'app-img-tab',
  imports: [IconComponent, MissingRightComponent],
  template: `
    @if (denied()) {
      <mc-missing-right title="Le catalogue d’imagerie n’est pas accessible à votre profil." right="Imagerie · voir" />
    } @else {
      <div class="img">
        <div class="img__catalog">
          @if (!allowed()) {
            <mc-missing-right title="Vous pouvez suivre les examens, pas en demander." right="Imagerie · créer" />
          }
          @for (g of groups(); track g.code) {
            <section class="panel img__group">
              <span class="img__title">{{ g.name }}</span>
              @if (!g.equipped) { <p class="img__muted">Non équipé : orientation externe. Remettez au patient une demande papier pour un centre partenaire.</p> }
              <div class="img__items">
                @for (e of g.exams; track e.id) {
                  <button type="button" class="img__item" [class.img__item--on]="selected() === e.id" [attr.aria-pressed]="selected() === e.id"
                          [disabled]="!canCreate() || !g.equipped" (click)="selected.set(selected() === e.id ? null : e.id)">
                    <mc-icon [name]="selected() === e.id ? 'radio_button_checked' : 'radio_button_unchecked'" aria-hidden="true"></mc-icon>{{ e.label }}
                  </button>
                }
              </div>
            </section>
          }
        </div>

        <aside class="panel img__summary" aria-label="Demande d’imagerie">
          <span class="panel__title">Demande d’imagerie</span>
          <span class="img__strong">{{ selectedLabel() ?? 'Aucun examen choisi' }}</span>
          @if (allergies().length) {
            <p class="notice notice--danger" role="note"><mc-icon name="allergy" aria-hidden="true"></mc-icon>Allergies : {{ allergies().join(', ') }} (produit de contraste à signaler).</p>
          }
          <label class="img__field"><span>Renseignements cliniques <span class="req">*</span></span>
            <textarea class="input" rows="4" aria-required="true" [disabled]="!canCreate()" [value]="clinical()" (input)="clinical.set($any($event.target).value)"
                      placeholder="Pourquoi cet examen ? Signes, durée, question posée au radiologue."></textarea></label>
          <div class="chips" role="group" aria-label="Urgence">
            <button type="button" class="chip chip--grow" [class.chip--on]="!urgent()" [disabled]="!canCreate()" (click)="urgent.set(false)">Non urgent</button>
            <button type="button" class="chip chip--grow" [class.chip--on]="urgent()" [disabled]="!canCreate()" (click)="urgent.set(true)">Urgent</button>
          </div>
          <button type="button" class="btn btn--primary btn--lg" [disabled]="!ready()" (click)="send()">Envoyer la demande</button>
          @if (!clinicalOk() && selected() !== null) { <span class="img__muted">Les renseignements cliniques sont obligatoires.</span> }
        </aside>
      </div>

      @if (linked().length) {
        <section class="panel">
          <span class="panel__title">Demandées pendant cette consultation</span>
          @for (r of linked(); track r.id) {
            <div class="img__row"><strong>{{ r.exam }}</strong><span class="img__muted mono">{{ r.code }}</span><span class="status">{{ r.status }}</span>@if (r.urgent) { <span class="status status--danger">Urgent</span> }</div>
          }
        </section>
      }

      @if (history().length) {
        <section class="panel">
          <span class="panel__title">Examens d’imagerie de la patiente</span>
          @for (r of history(); track r.id) {
            <div class="img__row">
              <strong>{{ r.exam }}</strong><span class="img__muted">{{ r.slot }}</span><span class="status">{{ r.status }}</span>
              @if (r.conclusion) { <span class="img__conclusion">{{ r.conclusion }}</span> }
            </div>
          }
        </section>
      }
    }
  `,
  styles: `
    .img { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: var(--space-5); align-items: start; }
    .img__catalog { display: flex; flex-direction: column; gap: var(--space-4); }
    .img__group, .img__summary { gap: var(--space-3); }
    .img__title, .img__strong { font-weight: var(--font-weight-bold); }
    .img__items { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: var(--space-2); }
    .img__item { display: flex; align-items: center; gap: var(--space-2); min-height: var(--control-h); padding: 0 var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .img__item--on { border-color: var(--color-accent); background: var(--color-accent-tint); }
    .img__item:disabled { opacity: .55; cursor: not-allowed; }
    .img__item:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .img__muted { margin: 0; color: var(--color-text-secondary); font-size: var(--text-sm); }
    .img__field { display: flex; flex-direction: column; gap: var(--space-1); font-weight: var(--font-weight-semibold); }
    .img__row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border); }
    .img__conclusion { flex-basis: 100%; color: var(--color-text-secondary); }
    .req { color: var(--color-danger-text); }
    @media (max-width: 1000px) { .img { grid-template-columns: 1fr; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImgTabComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly file = inject(PatientFileStore);
  private readonly api = inject(ImagingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  private readonly options = signal<ImagingOptions | null>(null);
  protected readonly denied = signal(false);
  protected readonly history = signal<PrescriberRow[]>([]);
  protected readonly selected = signal<number | null>(null);
  protected readonly clinical = signal('');
  protected readonly urgent = signal(false);
  protected readonly busy = signal(false);

  protected readonly allergies = this.file.allergies;
  protected readonly linked = computed(() => this.store.data()?.imaging ?? []);
  /** Le profil a-t-il le droit de demander (indépendamment de l'état de la consultation) ? */
  protected readonly allowed = computed(() => this.auth.hasPermission(Permission.ImagerieCreer));
  protected readonly canCreate = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.ImagerieCreer));
  protected readonly groups = computed(() => {
    const o = this.options();
    if (!o) return [];
    return o.devices.map((d) => ({ code: d.code, name: d.name, equipped: d.equipped, exams: o.exams.filter((e) => e.device === d.code) })).filter((g) => g.exams.length > 0 || !g.equipped);
  });
  protected readonly selectedLabel = computed(() => this.options()?.exams.find((e) => e.id === this.selected())?.label ?? null);
  protected readonly clinicalOk = computed(() => this.clinical().trim().length >= 3);
  protected readonly ready = computed(() => this.canCreate() && this.selected() !== null && this.clinicalOk() && !this.busy());

  constructor() {
    this.api.options().subscribe({ next: (o) => this.options.set(o), error: (e: HttpErrorResponse) => this.denied.set(e.status === 403) });
    const code = this.file.file()?.patient.code ?? this.store.data()?.patient.code;
    if (code) this.api.forPatient(code).subscribe({ next: (r) => this.history.set(r), error: () => undefined });
  }

  protected send(): void {
    const c = this.store.data();
    const tariffId = this.selected();
    if (!c || tariffId === null || !this.ready()) return;
    this.busy.set(true);
    this.api.create({
      patient: c.patient.code, tariff_id: tariffId, practitioner_id: c.practitioner.id, urgent: this.urgent(),
      clinical: this.clinical().trim(), origin: 'Consultation', consultation_id: c.id,
    }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(`Demande ${r.code} envoyée au service d’imagerie.`);
        this.selected.set(null);
        this.clinical.set('');
        this.urgent.set(false);
        this.store.refresh();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
