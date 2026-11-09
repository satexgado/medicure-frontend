import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ErMatch, ErVisitView, LEVEL_STYLE, ORIENTATION_ICONS, duration } from '../data/er.model';
import { ErService } from '../data/er.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Fiche urgence : identité à compléter (dossiers possibles), actes, analyses urgentes, médecin, observations, orientation. */
@Component({
  selector: 'app-er-sheet',
  imports: [PatientLinkDirective, IconComponent, RouterLink],
  templateUrl: './fiche.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FicheUrgenceComponent {
  readonly id = input.required<string>();

  private readonly api = inject(ErService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly styles = LEVEL_STYLE;
  protected readonly icons = ORIENTATION_ICONS;
  protected readonly visit = signal<ErVisitView | null>(null);
  protected readonly found = signal<ErMatch[]>([]);
  protected readonly obs = signal('');
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.UrgencesModifier));
  protected readonly canOrient = computed(() => this.auth.hasPermission(Permission.UrgencesValider));
  protected readonly closed = computed(() => this.visit()?.orientation != null);
  protected readonly orientations = computed(() => Object.entries(this.visit()?.options.orientations ?? {}).map(([code, label]) => ({ code, label })));
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      this.api.visit(Number(this.id())).subscribe({
        next: (v) => {
          this.visit.set(v);
          this.obs.set(v.observations ?? '');
        },
        error: () => void this.router.navigate(['/urgences/tableau']),
      });
    });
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
        this.visit.set(v);
        if (message) this.toast.success(message);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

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
