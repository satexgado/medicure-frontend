import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { LabCompteRenduComponent } from '../compte-rendu/compte-rendu.component';
import { LabCorrectionsComponent } from '../corrections/corrections.component';
import { LabDetail } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { LabPrelevementsComponent } from '../prelevements/prelevements.component';
import { LabSaisieComponent } from '../saisie/saisie.component';
import { LabValidationComponent } from '../validation/validation.component';

export type StepKey = 'prelevement' | 'saisie' | 'validation' | 'compte-rendu' | 'correction';

interface Step {
  key: StepKey;
  label: string;
  /** Droit pour AGIR dans l'étape (au moins un) ; sans lui, la phrase de droit s'affiche. */
  right: Permission[];
  /** Rang du circuit à partir duquel l'étape s'ouvre (les étapes futures sont désactivées). */
  from: number;
}

export const STEPS: Step[] = [
  { key: 'prelevement', label: 'Prélèvement', right: [Permission.LaboratoireVoir], from: 0 },
  { key: 'saisie', label: 'Saisie', right: [Permission.LaboratoireModifier, Permission.LaboratoireValider], from: 2 },
  { key: 'validation', label: 'Validation', right: [Permission.LaboratoireValider], from: 4 },
  { key: 'compte-rendu', label: 'Compte rendu', right: [Permission.LaboratoireVoir], from: 5 },
  { key: 'correction', label: 'Correction', right: [Permission.LaboratoireValider], from: 5 },
];

/** Étape en cours selon le rang de la demande dans le circuit (0-1 prélèvement, 2-3 saisie, 4 validation, 5-6 compte rendu). */
export function currentStep(stage: number): number {
  return stage <= 1 ? 0 : stage <= 3 ? 1 : stage === 4 ? 2 : 3;
}

/**
 * Tiroir d'une demande d'analyses, ouvert depuis le tableau de suivi (`?demande=DEM-…&etape=…` : Retour le ferme). En-tête (patient, prescripteur
 * et son téléphone, service, renseignements cliniques), barre d'étapes (les futures sont désactivées, une étape passée se relit d'un clic) et,
 * dessous, l'étape elle-même : les composants des anciens écrans (prélèvements, saisie, validation, compte rendu, corrections) en mode intégré.
 * Un profil en lecture seule suit les étapes SANS voir aucune valeur avant la validation (le serveur les retient).
 */
@Component({
  selector: 'app-lab-demande',
  imports: [IconComponent, PatientLinkDirective, LabPrelevementsComponent, LabSaisieComponent, LabValidationComponent, LabCompteRenduComponent, LabCorrectionsComponent],
  template: `
    <div class="ld-backdrop" (click)="closed.emit()"></div>
    <aside class="ld" role="dialog" aria-modal="true" [attr.aria-label]="'Demande ' + code()">
      <header class="ld__head">
        <div>
          <span class="mono ld__code">{{ code() }}</span>
          @if (detail(); as d) {
            <span class="status">{{ d.status }}</span>
            @if (d.urgent) { <span class="status status--danger">URGENT</span> }
          }
        </div>
        <button type="button" class="icon-btn" aria-label="Fermer" (click)="closed.emit()"><mc-icon name="close" aria-hidden="true"></mc-icon></button>
      </header>

      @if (detail(); as d) {
        <div class="ld__body">
          <section class="ld__who">
            <strong class="ld__name"><span [mcPatient]="d.patient.code">{{ d.patient.nom_complet }}</span></strong>
            <span class="ld__muted">{{ d.age_sexe }} · {{ d.service }} · demandé à {{ d.created }}</span>
            <span class="ld__muted">Prescripteur : {{ d.prescriber.name }}@if (d.prescriber.phone) { · <a class="mono" [href]="'tel:' + d.prescriber.phone">{{ d.prescriber.phone }}</a> }</span>
            <span class="ld__muted">Examens : {{ d.tests.join(', ') }}</span>
            @if (d.clinical_info) { <p class="notice"><mc-icon name="info" aria-hidden="true"></mc-icon><span>{{ d.clinical_info }}</span></p> }
          </section>

          <div class="ld__steps" role="tablist" aria-label="Étapes de la demande">
            @for (s of steps; track s.key; let i = $index) {
              <button type="button" role="tab" class="ld__step" [class.ld__step--on]="shown() === s.key" [class.ld__step--past]="i < current() && shown() !== s.key"
                [disabled]="d.stage < s.from" [attr.aria-selected]="shown() === s.key" [attr.aria-current]="i === current() ? 'step' : null" (click)="choose(s.key)">
                <span class="ld__n">{{ i + 1 }}</span>{{ s.label }}
              </button>
            }
          </div>

          <section class="ld__step-body" [attr.aria-label]="'Étape ' + shown()">
            @if (!allowed()) {
              <p class="notice" role="note"><mc-icon name="lock" aria-hidden="true"></mc-icon><span>{{ lockedText() }}</span></p>
            } @else {
              @switch (shown()) {
                @case ('prelevement') { <app-lab-prelevements [code]="code()" [embedded]="true" (changed)="refresh()" /> }
                @case ('saisie') { <app-lab-saisie [code]="code()" [embedded]="true" (changed)="refresh()" /> }
                @case ('validation') { <app-lab-validation [code]="code()" [embedded]="true" (changed)="refresh()" /> }
                @case ('compte-rendu') { <app-lab-compte-rendu [code]="code()" [embedded]="true" (changed)="refresh()" /> }
                @case ('correction') { <app-lab-corrections [code]="code()" [embedded]="true" (changed)="refresh()" /> }
              }
            }
          </section>
        </div>
      } @else if (failed()) {
        <div class="ld__body"><p class="notice notice--danger" role="alert">La demande n’a pas pu être chargée. <button type="button" class="btn btn--ghost" (click)="load()">Réessayer</button></p></div>
      } @else {
        <div class="ld__body"><div class="skeleton ld__skeleton"></div></div>
      }
    </aside>
  `,
  styles: `
    .ld-backdrop { position: fixed; inset: 0; z-index: var(--z-drawer-backdrop); background: rgb(0 0 0 / 0.4); }
    .ld { position: fixed; top: 0; right: 0; bottom: 0; z-index: var(--z-drawer); width: min(900px, 100vw); display: flex; flex-direction: column; background: var(--color-surface); box-shadow: var(--shadow-lg); }
    .ld__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--color-border); }
    .ld__head > div { display: flex; align-items: center; gap: var(--space-2); }
    .ld__code { font-weight: var(--font-weight-bold); font-size: var(--text-lg); }
    .ld__body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-5); padding: var(--space-5); }
    .ld__skeleton { height: 120px; }
    .ld__who { display: flex; flex-direction: column; gap: var(--space-1); }
    .ld__name { font-size: var(--text-xl); }
    .ld__muted { color: var(--color-text-secondary); font-size: var(--text-sm); margin: 0; }
    .ld__steps { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .ld__step { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--control-h); padding: 0 var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-full); color: var(--color-text-primary); background: var(--color-surface); font: inherit; cursor: pointer; }
    .ld__step:disabled { color: var(--color-text-tertiary); background: var(--color-surface-2); cursor: not-allowed; }
    .ld__step--on { border-color: var(--color-accent); background: var(--color-accent); color: var(--color-on-accent); }
    .ld__step--past { background: var(--color-accent-tint); color: var(--color-accent-text); }
    .ld__n { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: var(--radius-full); background: var(--color-surface-2); color: var(--color-text-primary); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
    .ld__step-body { min-width: 0; }
    @media (max-width: 720px) { .ld { width: 100vw; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemandeDrawerComponent {
  readonly code = input.required<string>();
  /** Étape demandée par l'adresse (`?etape=`) ; sinon l'étape en cours de la demande. */
  readonly etape = input<string | null>(null);
  readonly closed = output<void>();
  /** Une étape a avancé : le tableau de suivi se recharge. */
  readonly changed = output<void>();

  private readonly api = inject(LabService);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly steps = STEPS;
  protected readonly detail = signal<LabDetail | null>(null);
  protected readonly failed = signal(false);
  /** Étape ouverte à la main ; sinon on suit l'étape en cours (elle avance quand la demande avance). */
  private readonly picked = signal<StepKey | null>(null);
  protected readonly current = computed(() => currentStep(this.detail()?.stage ?? 0));
  protected readonly shown = computed<StepKey>(() => {
    const d = this.detail();
    const wanted = this.picked() ?? (STEPS.find((s) => s.key === this.etape())?.key ?? null);
    const step = STEPS.find((s) => s.key === wanted);
    if (step && d && d.stage >= step.from) return step.key;
    return STEPS[this.current()].key;
  });
  private readonly step = computed(() => STEPS.find((s) => s.key === this.shown())!);
  /** A-t-on le droit d'AGIR dans cette étape ? Sans lui : phrase de droit, jamais un écran vide ou une valeur. */
  protected readonly allowed = computed(() => {
    const d = this.detail();
    const s = this.step();
    const may = s.right.some((p) => this.auth.hasPermission(p));
    // Une demande validée se relit avec « voir » ; avant, les valeurs exigent saisir ou valider.
    if (s.key === 'saisie' && d && d.stage >= 5) return this.auth.hasPermission(Permission.LaboratoireVoir);
    return may;
  });
  protected readonly lockedText = computed(() => {
    const s = this.step();
    return s.right.length === 1 && s.right[0] === Permission.LaboratoireVoir
      ? 'Il faut le droit « Laboratoire · voir ».'
      : s.key === 'saisie'
        ? 'Les valeurs ne s’affichent qu’après validation par le biologiste (droit « Laboratoire · modifier » pour les saisir). La demande reste suivie.'
        : s.key === 'validation'
          ? 'Signer demande le droit « Laboratoire · valider ». La demande reste « À valider ».'
          : 'Il faut le droit « Laboratoire · valider ».';
  });

  constructor() {
    effect(() => {
      this.code();
      untracked(() => {
        this.picked.set(null);
        this.load();
      });
    });
    // Le focus entre dans le tiroir à l'ouverture ; Échap le ferme.
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.icon-btn')?.focus());
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') this.closed.emit();
    };
    document.addEventListener('keydown', onKey);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey));
  }

  protected choose(key: StepKey): void {
    this.picked.set(key);
  }

  /** Une étape a avancé : on relit la demande, l'étape en cours suit, et le tableau se recharge. */
  protected refresh(): void {
    this.picked.set(null);
    this.load();
    this.changed.emit();
  }

  protected load(): void {
    this.failed.set(false);
    this.api.detail(this.code()).subscribe({ next: (d) => this.detail.set(d), error: () => this.failed.set(true) });
  }
}
