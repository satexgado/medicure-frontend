import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { MissingRightComponent } from '../../../shared/ui/missing-right/missing-right.component';
import { TabsScrollDirective } from '../../../shared/ui/tabs-scroll/tabs-scroll.directive';
import { ConstantesComponent } from '../constantes/constantes.component';
import { CourbesComponent } from '../courbes/courbes.component';
import { NursingStore } from '../data/nursing.store';
import { SoinsComponent } from '../soins/soins.component';
import { TransmissionsComponent } from '../transmissions/transmissions.component';

export type PatientTab = 'soins' | 'constantes' | 'courbes' | 'transmissions';
const TABS: { key: PatientTab; label: string; icon: string }[] = [
  { key: 'soins', label: 'Soins', icon: 'medication' },
  { key: 'constantes', label: 'Constantes', icon: 'monitor_heart' },
  { key: 'courbes', label: 'Courbes', icon: 'show_chart' },
  { key: 'transmissions', label: 'Transmissions', icon: 'forum' },
];

/**
 * Écran « Patient » de l'infirmier : un bandeau (lit, identité, motif, médecin, allergies) et quatre onglets — soins du patient,
 * constantes, courbes, transmissions — sans resélectionner le patient. Ouvert depuis la carte d'un soin (`?soin=` met ce soin en évidence) ;
 * l'onglet est dans l'adresse (`?onglet=`) : Retour et rechargement le gardent. Soins : `prescriptions_soins.voir` ; les trois autres :
 * `dossier_medical.voir` (saisir avec `modifier`, géré par chaque onglet).
 */
@Component({
  selector: 'app-inf-patient',
  imports: [RouterLink, IconComponent, PatientLinkDirective, TabsScrollDirective, MissingRightComponent, SoinsComponent, ConstantesComponent, CourbesComponent, TransmissionsComponent],
  template: `
    <div class="ip">
      <a class="ip__back" routerLink="/infirmier/soins"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Mes soins</a>
      <h1 class="sr-only">Patient {{ patient()?.nom_complet ?? code() }}</h1>

      <section class="panel ip__band" aria-label="Patient">
        <span class="ip__bed">{{ patient()?.bed ?? patient()?.room ?? '—' }}</span>
        <div class="ip__who">
          <strong class="ip__name"><span [mcPatient]="code()">{{ patient()?.nom_complet ?? code() }}</span></strong>
          @if (patient(); as p) {
            <span class="ip__sub">
              {{ p.sexe === 'F' ? 'Femme' : p.sexe === 'M' ? 'Homme' : '' }}@if (p.age !== null && p.age !== undefined) { · {{ p.age }} ans }@if (p.day) { · jour {{ p.day }} d’hospitalisation }@if (p.doctor) { · {{ p.doctor }} }
            </span>
            @if (p.motif) { <span class="ip__sub">Motif : {{ p.motif }}</span> }
          } @else {
            <span class="ip__sub">Aucun soin prévu aujourd’hui pour ce patient.</span>
          }
        </div>
        @if (patient(); as p) {
          @if (p.allergies.length) {
            <div class="ip__allergy" role="alert"><mc-icon name="allergy" aria-hidden="true"></mc-icon>Allergies : {{ p.allergies.join(', ') }}</div>
          } @else {
            <div class="ip__none">Aucune allergie connue</div>
          }
        }
      </section>

      <div class="tabs ip__tabs" role="tablist" aria-label="Sections du patient">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" class="tabs__tab" [class.tabs__tab--on]="tab() === t.key" [attr.aria-selected]="tab() === t.key" (click)="select(t.key)">
            <mc-icon [name]="t.icon" aria-hidden="true"></mc-icon>{{ t.label }}
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('soins') {
          @if (canSoins()) { <app-soins [patient]="code()" [focus]="focusId()" /> }
          @else { <mc-missing-right title="Les soins du patient ne sont pas accessibles à votre profil." right="Prescriptions et soins · voir" /> }
        }
        @case ('constantes') {
          @if (canRecord()) { <app-constantes [patient]="code()" [embedded]="true" /> }
          @else { <mc-missing-right title="Les constantes du patient ne sont pas accessibles à votre profil." right="Dossier médical · voir" /> }
        }
        @case ('courbes') {
          @if (canRecord()) { <app-courbes [patient]="code()" [embedded]="true" /> }
          @else { <mc-missing-right title="Les courbes du patient ne sont pas accessibles à votre profil." right="Dossier médical · voir" /> }
        }
        @case ('transmissions') {
          @if (canRecord()) { <app-transmissions [patient]="code()" [embedded]="true" /> }
          @else { <mc-missing-right title="Les transmissions du patient ne sont pas accessibles à votre profil." right="Dossier médical · voir" /> }
        }
      }
    </div>
  `,
  styles: `
    .ip { display: flex; flex-direction: column; gap: var(--space-4); }
    .ip__back { align-self: flex-start; display: inline-flex; align-items: center; gap: var(--space-2); color: var(--color-accent-text); font-weight: var(--font-weight-semibold); text-decoration: none; }
    .ip__band { flex-direction: row; flex-wrap: wrap; align-items: center; gap: var(--space-4); }
    .ip__bed { min-width: 56px; padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); background: var(--color-accent-tint); color: var(--color-accent-text); font-family: var(--font-mono); font-weight: var(--font-weight-bold); text-align: center; }
    .ip__who { flex: 1; min-width: 220px; display: flex; flex-direction: column; }
    .ip__name { font-size: var(--text-xl); }
    .ip__sub { color: var(--color-text-secondary); font-size: var(--text-sm); }
    .ip__allergy { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); background: var(--color-danger); color: var(--color-on-danger); font-weight: var(--font-weight-bold); }
    .ip__none { color: var(--color-text-tertiary); font-size: var(--text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientPageComponent {
  private readonly store = inject(NursingStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Code du patient (paramètre de route `:code`). */
  readonly code = input.required<string>();
  /** Soin touché dans la liste (`?soin=`), mis en évidence. */
  readonly soin = input<string>();
  /** Onglet affiché (`?onglet=`). */
  readonly onglet = input<string>();

  protected readonly tabs = TABS;
  protected readonly canSoins = computed(() => this.auth.hasPermission(Permission.PrescriptionsSoinsVoir));
  protected readonly canRecord = computed(() => this.auth.hasPermission(Permission.DossierMedicalVoir));
  protected readonly patient = computed(() => this.store.patients().find((p) => p.code === this.code()) ?? null);
  protected readonly focusId = computed(() => {
    const n = Number(this.soin());
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  protected readonly tab = computed<PatientTab>(() => {
    const wanted = TABS.find((t) => t.key === this.onglet())?.key;
    return wanted ?? (this.canSoins() ? 'soins' : 'constantes');
  });

  constructor() {
    void this.store.loadPatients();
  }

  protected select(tab: PatientTab): void {
    void this.router.navigate([], { queryParams: { onglet: tab }, queryParamsHandling: 'merge' });
  }
}
