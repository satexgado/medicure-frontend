import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { LabDetail } from '../data/lab.model';
import { LabService } from '../data/lab.service';

interface Step { key: string; label: string; path: string; right: Permission }

const STEPS: Step[] = [
  { key: 'prelevement', label: 'Prélèvement', path: 'prelevements', right: Permission.LaboratoireVoir },
  { key: 'saisie', label: 'Saisie', path: 'saisie', right: Permission.LaboratoireVoir },
  { key: 'validation', label: 'Validation', path: 'validation', right: Permission.LaboratoireValider },
  { key: 'compte-rendu', label: 'Compte rendu', path: 'compte-rendu', right: Permission.LaboratoireVoir },
  { key: 'correction', label: 'Correction', path: 'corrections', right: Permission.LaboratoireValider },
];

/** Étape en cours selon le rang de la demande dans le circuit (0-1 prélèvement, 2-3 saisie, 4 validation, 5-6 compte rendu). */
export function currentStep(stage: number): number {
  return stage <= 1 ? 0 : stage <= 3 ? 1 : stage === 4 ? 2 : 3;
}

/**
 * Tiroir d'une demande d'analyses, ouvert depuis le tableau de suivi (`?demande=DEM-…` : Retour le ferme). Il rassemble l'en-tête
 * (patient, prescripteur et son téléphone, service, renseignements cliniques), la barre des étapes (chaque étape ouvre l'écran où la faire)
 * et, pour qui a le droit de les voir, les résultats. Un profil en lecture seule suit la demande SANS voir aucune valeur (le serveur les retient
 * jusqu'à la validation).
 */
@Component({
  selector: 'app-lab-demande',
  imports: [RouterLink, IconComponent, PatientLinkDirective],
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

          <nav class="ld__steps" aria-label="Étapes de la demande">
            @for (s of steps; track s.key; let i = $index) {
              @if (can(s)) {
                <a class="ld__step" [class.ld__step--on]="i === current()" [class.ld__step--past]="i < current()" [routerLink]="['/laboratoire', s.path]" [queryParams]="{ code: d.code }" [attr.aria-current]="i === current() ? 'step' : null">
                  <span class="ld__n">{{ i + 1 }}</span>{{ s.label }}
                </a>
              } @else {
                <span class="ld__step ld__step--off" [attr.title]="'Il faut le droit « ' + s.right + ' »'"><mc-icon name="lock" aria-hidden="true"></mc-icon>{{ s.label }}</span>
              }
            }
          </nav>

          <section aria-label="Résultats">
            <strong class="ld__h">Résultats</strong>
            @if (hasValues()) {
              @for (r of d.results; track r.id) {
                <div class="ld__row" [class.ld__row--crit]="r.flag === 'C'">
                  <span>{{ r.label }}<small>{{ r.test }}</small></span>
                  <strong class="mono">{{ r.value ?? '—' }} {{ r.unit }}</strong>
                  <span class="ld__muted">{{ r.ref }}</span>
                  @if (r.flag) { <span class="lab-flag" [class.lab-flag--crit]="r.flag === 'C'">{{ r.flag }}</span> }
                </div>
              }
            } @else if (d.results.length) {
              <p class="ld__muted"><mc-icon name="lock" aria-hidden="true"></mc-icon> Les valeurs ne s’affichent qu’après validation par le biologiste.</p>
            } @else {
              <p class="ld__muted">Pas encore de résultat : l’échantillon n’a pas été réceptionné.</p>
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
    .ld { position: fixed; top: 0; right: 0; bottom: 0; z-index: var(--z-drawer); width: min(780px, 100vw); display: flex; flex-direction: column; background: var(--color-surface); box-shadow: var(--shadow-lg); }
    .ld__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--color-border); }
    .ld__head > div { display: flex; align-items: center; gap: var(--space-2); }
    .ld__code { font-weight: var(--font-weight-bold); font-size: var(--text-lg); }
    .ld__body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-5); padding: var(--space-5); }
    .ld__skeleton { height: 120px; }
    .ld__who { display: flex; flex-direction: column; gap: var(--space-1); }
    .ld__name { font-size: var(--text-xl); }
    .ld__muted { color: var(--color-text-secondary); font-size: var(--text-sm); margin: 0; }
    .ld__h { display: block; margin-bottom: var(--space-2); }
    .ld__steps { display: flex; flex-wrap: wrap; gap: var(--space-2); }
    .ld__step { display: inline-flex; align-items: center; gap: var(--space-2); min-height: var(--control-h); padding: 0 var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-full); color: var(--color-text-primary); text-decoration: none; background: var(--color-surface); }
    .ld__step--on { border-color: var(--color-accent); background: var(--color-accent); color: var(--color-on-accent); }
    .ld__step--past { background: var(--color-accent-tint); color: var(--color-accent-text); }
    .ld__step--off { color: var(--color-text-tertiary); background: var(--color-surface-2); }
    .ld__n { display: inline-grid; place-items: center; width: 20px; height: 20px; border-radius: var(--radius-full); background: var(--color-surface-2); color: var(--color-text-primary); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
    .ld__row { display: grid; grid-template-columns: 1fr auto auto auto; gap: var(--space-3); align-items: center; padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border); }
    .ld__row small { display: block; color: var(--color-text-tertiary); }
    .ld__row--crit { color: var(--color-danger-text); }
    @media (max-width: 720px) { .ld { width: 100vw; } .ld__row { grid-template-columns: 1fr auto; } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemandeDrawerComponent {
  readonly code = input.required<string>();
  readonly closed = output<void>();

  private readonly api = inject(LabService);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly steps = STEPS;
  protected readonly detail = signal<LabDetail | null>(null);
  protected readonly failed = signal(false);
  protected readonly current = computed(() => currentStep(this.detail()?.stage ?? 0));
  /** Des valeurs sont-elles réellement servies ? (le serveur les retient aux profils en lecture seule avant la validation) */
  protected readonly hasValues = computed(() => (this.detail()?.results ?? []).some((r) => r.value !== null));

  constructor() {
    effect(() => {
      this.code();
      untracked(() => this.load());
    });
    // Le focus entre dans le tiroir à l'ouverture ; Échap le ferme.
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.icon-btn')?.focus());
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') this.closed.emit();
    };
    document.addEventListener('keydown', onKey);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('keydown', onKey));
  }

  protected can(step: Step): boolean {
    return this.auth.hasPermission(step.right);
  }

  protected load(): void {
    this.failed.set(false);
    this.api.detail(this.code()).subscribe({ next: (d) => this.detail.set(d), error: () => this.failed.set(true) });
  }
}
