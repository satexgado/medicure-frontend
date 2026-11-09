import { ChangeDetectionStrategy, Component, effect, inject, input } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Écran à ouvrir selon l'avancement (maquette) : suivi, salle de naissance, puis nouveau-né après l'accouchement. */
function entryTab(stage: string): string {
  return stage === 'Post-partum' ? 'nouveau-ne' : stage === 'Salle de naissance' ? 'salle' : 'suivi';
}

/** Enveloppe d'un dossier de grossesse : identité de la mère, terme, G/P, lien avec le nouveau-né, onglets des six écrans. */
@Component({
  selector: 'app-mat-dossier',
  imports: [PatientLinkDirective, IconComponent, RouterLink, RouterLinkActive, RouterOutlet],
  providers: [DossierState],
  template: `
    <div class="page page--wide">
      <a class="bl-back" routerLink="/maternite/dossiers"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Dossiers</a>
      @if (file(); as f) {
        <header class="bl-head">
          <div class="bl-head__id"><strong class="bl-head__name" [mcPatient]="f.mother.code">{{ f.mother.name }}</strong><span class="adm-muted">{{ f.mother.age ?? '?' }} ans · {{ f.mother.gp }} · {{ f.mother.term }} · {{ f.mother.code }}</span></div>
          <div class="bl-head__what"><span>Date prévue {{ f.mother.due }}@if (f.mother.blood_group) { · groupe {{ f.mother.blood_group }} }</span></div>
          @if (f.baby; as b) { <span class="mat-link"><mc-icon name="link" aria-hidden="true"></mc-icon>Nouveau-né {{ b.code }}</span> }
          <span class="mat-stage" [class.mat-stage--on]="f.stage !== 'Suivi prénatal'">{{ f.stage }}</span>
        </header>
        <nav class="bl-tabs" aria-label="Écrans du dossier">
          @for (t of tabs; track t.path) { <a [routerLink]="t.path" routerLinkActive="bl-tab--on" class="bl-tab"><mc-icon [name]="t.icon" aria-hidden="true"></mc-icon>{{ t.label }}</a> }
        </nav>
        <router-outlet />
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DossierComponent {
  /** Identifiant de la grossesse (paramètre de route). */
  readonly id = input.required<string>();

  protected readonly state = inject(DossierState);
  private readonly router = inject(Router);

  protected readonly file = this.state.file;
  protected readonly tabs = [
    { path: 'suivi', label: 'Suivi obstétrical', icon: 'pregnant_woman' },
    { path: 'salle', label: 'Salle de naissance', icon: 'monitor_heart' },
    { path: 'accouchement', label: 'Accouchement', icon: 'child_friendly' },
    { path: 'nouveau-ne', label: 'Nouveau-né', icon: 'child_care' },
    { path: 'post-partum', label: 'Post-partum', icon: 'bedtime' },
    { path: 'mere-enfant', label: 'Vue mère-enfant', icon: 'family_restroom' },
  ];

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.state.load(id).subscribe({
        next: (f) => {
          const base = `/maternite/dossier/${id}`;
          if (this.router.url.split('?')[0].replace(/\/$/, '') === base) void this.router.navigate([base, entryTab(f.stage)], { replaceUrl: true });
        },
        error: () => void this.router.navigate(['/maternite/dossiers']),
      });
    });
  }
}
