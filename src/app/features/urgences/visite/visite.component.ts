import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { AdmissionDrawerComponent } from '../../hospitalisation/admission/admission-drawer.component';
import { HospitalPlan, PlanBed } from '../../hospitalisation/data/hospital.model';
import { HospitalService } from '../../hospitalisation/data/hospital.service';
import { MissingRightComponent } from '../../../shared/ui/missing-right/missing-right.component';
import { ErMatch, ErVisitView, LEVEL_STYLE, ORIENTATION_ICONS, duration } from '../data/er.model';
import { ErService } from '../data/er.service';

const VITALS = [
  { key: 'ta', label: 'TA' }, { key: 'fc', label: 'FC' }, { key: 'spo', label: 'SpO2' }, { key: 't', label: 'T°' }, { key: 'fr', label: 'FR' }, { key: 'eva', label: 'Douleur' },
];

/**
 * Visite aux urgences : UNE page pour tout le passage (triage, soins, analyses, médecin, orientation) au lieu de deux écrans successifs.
 * Colonne fixe à gauche avec ce qu'il faut savoir tout de suite (allergies en rouge plein, constantes de triage datées, antécédents,
 * couverture, personne à prévenir) ; le serveur n'envoie les coordonnées qu'avec le droit administratif et dit « dossier non rattaché »
 * plutôt que de laisser croire à « aucune allergie ».
 */
@Component({
  selector: 'app-er-visit',
  imports: [PatientLinkDirective, IconComponent, RouterLink, AdmissionDrawerComponent, MissingRightComponent],
  templateUrl: './visite.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VisiteComponent {
  readonly id = input.required<string>();

  private readonly api = inject(ErService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly hospital = inject(HospitalService);

  protected readonly styles = LEVEL_STYLE;
  protected readonly icons = ORIENTATION_ICONS;
  protected readonly vitalFields = VITALS;
  protected readonly visit = signal<ErVisitView | null>(null);
  protected readonly found = signal<ErMatch[]>([]);
  protected readonly obs = signal('');
  protected readonly level = signal<number | null>(null);
  protected readonly box = signal<string | null>(null);
  protected readonly vitals = signal<Partial<Record<string, string>>>({});
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.UrgencesModifier));
  protected readonly canOrient = computed(() => this.auth.hasPermission(Permission.UrgencesValider));
  protected readonly canAdmit = computed(() => this.auth.hasPermission(Permission.HospitalisationCreer));
  /** Plan des lits chargé à l'ouverture du tiroir d'admission (lits libres, médecins). */
  protected readonly admitPlan = signal<HospitalPlan | null>(null);
  protected readonly admitting = signal(false);
  protected readonly admittedStay = signal<number | null>(null);
  protected readonly freeBeds = computed<PlanBed[]>(() => (this.admitPlan()?.beds ?? []).filter((b) => b.status === 'libre'));
  protected readonly closed = computed(() => this.visit()?.orientation != null);
  protected readonly orientations = computed(() => Object.entries(this.visit()?.options.orientations ?? {}).map(([code, label]) => ({ code, label })));
  /** Constantes de triage lues telles que le serveur les a gardées (jamais celles en cours de saisie). */
  protected readonly savedVitals = computed(() => VITALS.map((f) => ({ ...f, value: this.visit()?.vitals?.[f.key] })).filter((f) => !!f.value));
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      this.api.visit(Number(this.id())).subscribe({
        next: (v) => this.apply(v),
        error: () => void this.router.navigate(['/urgences/tableau']),
      });
    });
  }

  private apply(v: ErVisitView): void {
    this.visit.set(v);
    this.obs.set(v.observations ?? '');
    this.level.set(v.level);
    this.box.set(v.box);
    this.vitals.set(v.vitals ?? {});
  }

  protected elapsed(v: ErVisitView): string {
    return duration(v.elapsed);
  }

  protected has(list: { label: string }[], label: string): boolean {
    return list.some((x) => x.label === label);
  }

  /** Applique la réponse du serveur ; les erreurs de règle (analyse sans médecin, par exemple) s'affichent telles quelles. */
  private run(call: ReturnType<ErService['act']>, message?: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    call.subscribe({
      next: (v) => {
        this.busy.set(false);
        this.apply(v);
        if (message) this.toast.success(message);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  // ---- Triage ----

  protected setVital(key: string, value: string): void {
    this.vitals.update((v) => ({ ...v, [key]: value }));
  }

  /** « Valider le triage » reste sur la page : les soins et l'orientation se font tout de suite après. */
  protected saveTriage(): void {
    const v = this.visit();
    const level = this.level();
    if (!v || level === null) return;
    const label = v.options.levels.find((l) => l.level === level)?.label ?? '';
    const retriage = v.level !== null;
    this.run(this.api.triage(v.id, level, this.box(), this.vitals() as Record<string, string>), retriage ? `Nouvelle prise enregistrée : niveau ${level} (${label}).` : `Triage niveau ${level} (${label}) enregistré.`);
  }

  // ---- Soins, analyses, médecin ----

  protected act(label: string): void {
    if (!this.has(this.visit()?.acts ?? [], label)) this.run(this.api.act(Number(this.id()), label));
  }

  protected lab(label: string): void {
    if (!this.has(this.visit()?.labs ?? [], label)) this.run(this.api.lab(Number(this.id()), label), `${label} demandé en URGENT.`);
  }

  protected doctor(id: number): void {
    this.run(this.api.notes(Number(this.id()), id, null));
  }

  protected saveNotes(): void {
    this.run(this.api.notes(Number(this.id()), null, this.obs()), 'Observations enregistrées.');
  }

  protected orient(code: string, label: string): void {
    this.run(this.api.orient(Number(this.id()), code), `Orientation : ${label}.`);
  }

  // ---- Admission en hospitalisation (tiroir partagé avec le plan des lits) ----

  protected openAdmission(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.hospital.plan().subscribe({
      next: (p) => {
        this.busy.set(false);
        if (!p.beds.some((b) => b.status === 'libre')) return this.toast.error('Aucun lit libre pour le moment : libérez ou débloquez un lit depuis le plan des lits.');
        this.admitPlan.set(p);
        this.admitting.set(true);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected admitted(e: { plan: HospitalPlan; stayId: number }): void {
    this.admitting.set(false);
    this.admittedStay.set(e.stayId);
  }

  /** Médecin de la visite s'il est proposé à l'admission, sinon le premier de la liste. */
  protected visitDoctor(): number | null {
    const id = this.visit()?.practitioner_id ?? null;
    return this.admitPlan()?.doctors.some((d) => d.id === id) ? id : null;
  }

  // ---- Identité ----

  protected search(value: string): void {
    clearTimeout(this.timer);
    if (value.trim().length < 2) return this.found.set([]);
    this.timer = setTimeout(() => this.api.matches(value.trim()).subscribe({ next: (l) => this.found.set(l), error: () => this.found.set([]) }), 300);
  }

  protected link(m: ErMatch): void {
    this.found.set([]);
    this.run(this.api.link(Number(this.id()), m.code), `Rapproché du dossier ${m.code}.`);
  }

  protected newDossier(): void {
    this.run(this.api.newDossier(Number(this.id())), 'Dossier provisoire créé : identité à vérifier au guichet.');
  }
}
