import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalImagingItem, PortalResultItem, PortalSummary } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const STEPS = [
  "Venez au guichet avec une pièce d'identité (ou l'acte de naissance pour un enfant).",
  "L'agent vérifie votre identité et vous remet un code.",
  "Saisissez ce code ci-dessous. C'est fait une seule fois.",
];

/** Mes résultats : activation par code remis au guichet (une fois), puis liste des résultats validés et transmis à votre médecin. */
@Component({
  selector: 'app-portail-resultats',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (summary(); as s) {
      @if (!s.results_active) {
        <div class="pt-stack">
          <div class="pt-center"><span class="pt-badge-icon"><mc-icon name="badge" aria-hidden="true"></mc-icon></span>
            <h2 class="pt-title">Activez l'accès à vos résultats</h2>
            <p>Pour protéger vos informations, nous devons vérifier votre identité une fois.</p></div>
          @for (t of steps; track $index) { <div class="pt-step"><span class="pt-step__n">{{ $index + 1 }}</span><span>{{ t }}</span></div> }
          <label class="pt-field"><span>Code d'activation remis au guichet</span>
            <input class="pt-input pt-input--code" placeholder="Ex. 4K7-29P" autocomplete="off" [value]="code()" (input)="code.set($any($event.target).value)" /></label>
          <button type="button" class="pt-btn pt-btn--primary" [disabled]="!codeOk() || busy()" (click)="activate()">Activer</button>
        </div>
      } @else {
        <div class="pt-stack">
          <p class="pt-muted">Seuls les résultats validés par le biologiste et transmis à votre médecin apparaissent ici.</p>
          @for (r of results(); track r.id) {
            <a class="pt-row" [routerLink]="['/portail/resultats', r.id]">
              <mc-icon name="lab_profile" class="pt-row__icon" aria-hidden="true"></mc-icon>
              <span class="pt-row__txt"><strong>{{ r.title }}</strong><span class="pt-muted">{{ r.date }} · {{ r.prescriber }}</span>@if (r.is_new) { <span class="pt-new">Nouveau</span> }</span>
              <mc-icon name="chevron_right" aria-hidden="true"></mc-icon>
            </a>
          } @empty {
            @if (results() !== null && !imaging().length) { <div class="pt-empty">Aucun résultat pour le moment.</div> }
          }
          @if (imaging().length) {
            <h2 class="pt-title">Imagerie</h2>
            <p class="pt-muted">Conclusion des examens d'imagerie validés par le radiologue.</p>
            @for (m of imaging(); track m.id) {
              <div class="pt-row pt-row--static">
                <mc-icon name="radiology" class="pt-row__icon" aria-hidden="true"></mc-icon>
                <span class="pt-row__txt"><strong>{{ m.exam }}</strong><span class="pt-muted">{{ m.date }} · {{ m.prescriber ?? 'Médecin' }}@if (m.validated_by) { · {{ m.validated_by }} }</span>
                  <span>{{ m.conclusion }}</span>@if (m.corrected) { <span class="pt-muted">Compte rendu corrigé.</span> }</span>
              </div>
            }
          }
        </div>
      }
    }
  `,
})
export class PortailResultatsComponent {
  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);

  protected readonly steps = STEPS;
  protected readonly summary = signal<PortalSummary | null>(null);
  protected readonly results = signal<PortalResultItem[] | null>(null);
  protected readonly imaging = signal<PortalImagingItem[]>([]);
  protected readonly code = signal('');
  protected readonly busy = signal(false);
  protected readonly codeOk = computed(() => this.code().replace(/[^A-Za-z0-9]/g, '').length >= 6);

  constructor() {
    this.load();
  }

  private load(): void {
    this.portal.summary().subscribe({
      next: (s) => {
        this.summary.set(s);
        if (s.results_active) {
          this.portal.results().subscribe({ next: (r) => this.results.set(r), error: () => this.results.set([]) });
          this.portal.imaging().subscribe({ next: (r) => this.imaging.set(r), error: () => this.imaging.set([]) });
        }
      },
      error: () => undefined,
    });
  }

  protected activate(): void {
    if (!this.codeOk() || this.busy()) return;
    this.busy.set(true);
    this.portal.activate(this.code()).subscribe({
      next: () => {
        this.busy.set(false);
        this.code.set('');
        this.toast.success('Accès aux résultats activé.');
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
