import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientViewsComponent } from '../../../shared/patient-views/patient-views.component';
import { MissingRightComponent } from '../../../shared/ui/missing-right/missing-right.component';
import { ConstantesComponent } from '../constantes/constantes.component';
import { CourbesComponent } from '../courbes/courbes.component';
import { NursePatient } from '../data/nursing.model';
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

/** D'où l'on vient (`?from=`) : le lien de retour porte le nom de l'écran d'origine. */
const ORIGINS: Record<string, { label: string; path: string }> = {
  lits: { label: 'Plan des lits', path: '/hospitalisation/plan' },
  urgences: { label: 'Urgences', path: '/urgences/tableau' },
  recherche: { label: 'Recherche de patients', path: '/patients' },
  parcours: { label: 'Parcours des patients', path: '/parcours' },
};

/**
 * Écran « Patient » de l'infirmier : un bandeau (lit ou « Urg. » / « Ext. », identité, motif, médecin, allergies) et quatre onglets — soins du patient,
 * constantes, courbes, transmissions — sans resélectionner le patient. Ouvert depuis la carte d'un soin (`?soin=` met ce soin en évidence, onglet
 * Soins) ou SANS soin (recherche, plan des lits, fiche rapide) : une ligne neutre dit alors s'il y a un soin à venir et l'onglet ouvert est Constantes.
 * L'onglet est dans l'adresse (`?onglet=`). Soins : `prescriptions_soins.voir` ; les trois autres : `dossier_medical.voir` (saisir avec `modifier`).
 */
@Component({
  selector: 'app-inf-patient',
  imports: [RouterLink, IconComponent, PatientViewsComponent, PatientLinkDirective, MissingRightComponent, SoinsComponent, ConstantesComponent, CourbesComponent, TransmissionsComponent],
  template: `
    <div class="ip">
      <a class="ip__back" [routerLink]="origin().path"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>{{ origin().label }}</a>
      <h1 class="sr-only">Patient {{ patient()?.nom_complet ?? code() }}</h1>

      <section class="panel ip__band" aria-label="Patient">
        <span class="ip__bed" [class.ip__bed--urg]="patient()?.place?.kind === 'urgences'">
          <small>{{ placeTop() }}</small>{{ patient()?.place?.label ?? patient()?.bed ?? patient()?.room ?? '—' }}
        </span>
        <div class="ip__who">
          <strong class="ip__name"><span [mcPatient]="code()">{{ patient()?.nom_complet ?? code() }}</span></strong>
          @if (patient(); as p) {
            <span class="ip__sub">
              {{ p.sexe === 'F' ? 'Femme' : p.sexe === 'M' ? 'Homme' : '' }}@if (p.age !== null && p.age !== undefined) { · {{ p.age }} ans }@if (p.day) { · jour {{ p.day }} d’hospitalisation }@if (p.doctor) { · {{ p.doctor }} }
            </span>
            @if (p.motif) { <span class="ip__sub">{{ p.place?.kind === 'urgences' ? 'Urgences' : 'Motif' }} : {{ p.motif }}@if (p.place?.level) { · niveau {{ p.place?.level }} }</span> }
          }
        </div>
        @if (patient(); as p) {
          @if (p.allergies.length) {
            <div class="ip__allergy" role="alert"><mc-icon name="allergy" aria-hidden="true"></mc-icon>Allergies : {{ p.allergies.join(', ') }}</div>
          } @else if (p.allergies_known === false) {
            <div class="ip__allergy ip__allergy--unknown"><mc-icon name="help" aria-hidden="true"></mc-icon>Allergies : non renseignées</div>
          } @else {
            <div class="ip__none"><mc-icon name="check" aria-hidden="true"></mc-icon>Aucune allergie connue</div>
          }
        }
      </section>

      <mc-patient-views [code]="code()" current="soins" />

      @if (!soin() && canSoins()) {
        <section class="panel ip__next" aria-label="Soin à venir">
          <mc-icon [name]="next().icon" aria-hidden="true"></mc-icon>
          <span class="ip__next__txt"><strong>{{ next().title }}</strong><span>{{ next().sub }}</span></span>
          @if (next().taskId; as id) { <button type="button" class="btn btn--secondary" (click)="seeCare(id)">Voir le soin</button> }
        </section>
      }

      <div class="tabs ip__tabs" role="tablist" aria-label="Sections du patient">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" class="tabs__tab" [class.tabs__tab--on]="tab() === t.key" [attr.aria-selected]="tab() === t.key" (click)="select(t.key)">
            <mc-icon [name]="t.icon" aria-hidden="true"></mc-icon>{{ t.label }}@if (count(t.key); as n) { <span class="ip__count">{{ n }}</span> }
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
    .ip__bed { min-width: 56px; display: inline-flex; flex-direction: column; align-items: center; padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); background: var(--color-accent-tint); color: var(--color-accent-text); font-family: var(--font-mono); font-weight: var(--font-weight-bold); }
    .ip__bed small { font-size: var(--text-xs); font-weight: var(--font-weight-semibold); }
    .ip__bed--urg { background: var(--color-warning-tint); color: var(--color-warning-text); }
    .ip__who { flex: 1; min-width: 220px; display: flex; flex-direction: column; }
    .ip__name { font-size: var(--text-xl); }
    .ip__sub { color: var(--color-text-secondary); font-size: var(--text-sm); }
    .ip__allergy { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); background: var(--color-danger); color: var(--color-on-danger); font-weight: var(--font-weight-bold); }
    .ip__allergy--unknown { background: var(--color-warning-tint); color: var(--color-warning-text); }
    .ip__none { display: flex; align-items: center; gap: var(--space-2); padding: var(--space-2) var(--space-3); border-radius: var(--radius-md); background: var(--color-sunken); color: var(--color-text-secondary); font-size: var(--text-sm); }
    .ip__next { flex-direction: row; align-items: center; gap: var(--space-3); color: var(--color-text-secondary); }
    .ip__next__txt { flex: 1; display: flex; flex-direction: column; }
    .ip__next__txt strong { color: var(--color-text-primary); }
    .ip__count { margin-left: var(--space-2); padding: 0 var(--space-2); border-radius: var(--radius-full); background: var(--color-sunken); font-size: var(--text-xs); font-weight: var(--font-weight-bold); }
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
  /** Écran d'origine (`?from=lits|urgences|recherche`) : nomme le lien de retour. */
  readonly from = input<string>();

  protected readonly tabs = TABS;
  protected readonly canSoins = computed(() => this.auth.hasPermission(Permission.PrescriptionsSoinsVoir));
  protected readonly canRecord = computed(() => this.auth.hasPermission(Permission.DossierMedicalVoir));
  /** Bandeau lu par patient (le patient n'a pas forcément de soin aujourd'hui) ; à défaut, la liste du jour. */
  protected readonly patient = computed<NursePatient | null>(() => this.store.banners()[this.code()] ?? this.store.patients().find((p) => p.code === this.code()) ?? null);
  protected readonly origin = computed(() => ORIGINS[this.from() ?? ''] ?? { label: 'Mes soins', path: '/infirmier/soins' });
  protected readonly placeTop = computed(() => {
    const kind = this.patient()?.place?.kind;
    return kind === 'urgences' ? 'Box' : kind === 'externe' ? 'Hors lit' : 'Ch.';
  });
  protected readonly focusId = computed(() => {
    const n = Number(this.soin());
    return Number.isFinite(n) && n > 0 ? n : null;
  });
  protected readonly tab = computed<PatientTab>(() => {
    const wanted = TABS.find((t) => t.key === this.onglet())?.key;
    if (wanted) return wanted;
    // Un soin touché ouvre les soins ; sans soin, le geste le plus fréquent est la prise de constantes.
    if (this.soin() && this.canSoins()) return 'soins';
    return this.canRecord() ? 'constantes' : 'soins';
  });

  private readonly myTasks = computed(() => this.store.tasks().filter((t) => t.patient.code === this.code()));

  /** Ligne neutre qui remplace la carte du soin quand on arrive sans soin touché. */
  protected readonly next = computed<{ icon: string; title: string; sub: string; taskId: number | null }>(() => {
    const all = this.myTasks();
    const pending = all.filter((t) => t.status === 'À faire').sort((a, b) => a.time.localeCompare(b.time));
    if (!all.length) return { icon: 'event_available', title: 'Aucun soin prévu aujourd’hui', sub: 'Rien n’est prescrit pour ce patient ce jour. Constantes et transmissions restent possibles.', taskId: null };
    if (!pending.length) return { icon: 'event_available', title: 'Tous les soins du jour sont faits', sub: 'Constantes et transmissions restent possibles.', taskId: null };
    const now = this.store.now() || '00:00';
    const due = pending.filter((t) => t.time <= now);
    const first = due[0] ?? pending[0];
    const others = pending.length - 1;
    const tail = others > 0 ? ` · ${others} autre${others > 1 ? 's' : ''} aujourd’hui` : '';
    return due.length
      ? { icon: 'alarm', title: `${due.length} soin${due.length > 1 ? 's' : ''} à faire maintenant`, sub: `${first.time} · ${first.acte}${tail}`, taskId: first.id }
      : { icon: 'schedule', title: 'Pas de soin à faire maintenant', sub: `Prochain soin : ${first.time} · ${first.acte}${tail}`, taskId: first.id };
  });

  constructor() {
    void this.store.loadPatients();
    effect(() => void this.store.loadBanner(this.code()));
    effect(() => {
      if (this.canSoins()) void this.store.loadTasks();
      if (this.canRecord()) void this.store.loadTransmissions();
    });
  }

  /** Compteur d'un onglet : soins du jour, transmissions des dernières équipes (0 = pas de pastille). */
  protected count(key: PatientTab): number {
    if (key === 'soins') return this.myTasks().length;
    if (key === 'transmissions') return this.store.transmissions().filter((t) => t.patient.code === this.code()).length;
    return 0;
  }

  protected seeCare(id: number): void {
    void this.router.navigate([], { queryParams: { soin: id, onglet: 'soins' }, queryParamsHandling: 'merge' });
  }

  protected select(tab: PatientTab): void {
    void this.router.navigate([], { queryParams: { onglet: tab }, queryParamsHandling: 'merge' });
  }
}
