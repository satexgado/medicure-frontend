import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { SURGERY_TONE, SurgeryStatus } from '../data/bloc.model';
import { BlocService } from '../data/bloc.service';
import { SurgeryState } from './surgery-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Écran à ouvrir selon l'avancement (maquette) : programmée → préparation, préparée → check-list, terminée → compte rendu, sinon anesthésie. */
function entryTab(status: SurgeryStatus): string {
  return status === 'Programmée' || status === 'Annulée' ? 'preparation' : status === 'Patient préparé' ? 'checklist' : status === 'Terminée' ? 'compte-rendu' : 'anesthesie';
}

/** Enveloppe d'une intervention : identité du patient, allergie en évidence, équipe, salle et horaire, onglets des quatre temps, annulation avant le début. */
@Component({
  selector: 'app-bloc-intervention',
  imports: [PatientLinkDirective, IconComponent, RouterLink, RouterLinkActive, RouterOutlet, ConfirmModalComponent],
  providers: [SurgeryState],
  template: `
    <div class="page page--wide">
      <a class="bl-back" routerLink="/bloc/planning"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Planning</a>
      @if (s(); as op) {
        <header class="bl-head">
          <div class="bl-head__id">
            <strong class="bl-head__name" [mcPatient]="op.patient.code">{{ op.patient.name }}</strong>
            <span class="adm-muted">{{ op.patient.age ?? '?' }} ans · {{ op.patient.code }}</span>
          </div>
          <div class="bl-head__what">
            <span>{{ op.label }} · {{ op.room }} · {{ op.date }} {{ op.time }}</span>
            <small class="adm-muted">{{ op.surgeon }}{{ op.anesthetist ? ' · ' + op.anesthetist + ' (anesth.)' : '' }} · Anesthésie : {{ op.anesthesia_type.toLowerCase() }}{{ op.equipment ? ' · ' + op.equipment : '' }}</small>
          </div>
          <span class="bl-allergy" [class.bl-allergy--on]="op.allergies.length" role="status">
            <mc-icon name="allergy" aria-hidden="true"></mc-icon>{{ op.allergies.length ? 'Allergie : ' + op.allergies.join(', ') : 'Aucune allergie connue' }}
          </span>
          <span class="bl-status" [style.background]="tone(op.status).bg" [style.color]="tone(op.status).fg">{{ op.status }}</span>
          @if (canCancel()) { <button type="button" class="btn btn--ghost" (click)="cancelling.set(true)">Annuler l'intervention</button> }
        </header>
        @if (op.status === 'Annulée') { <div class="bl-note bl-note--warn" role="status"><mc-icon name="event_busy" aria-hidden="true"></mc-icon>Intervention annulée : {{ op.cancel_reason }}</div> }
        <nav class="bl-tabs" aria-label="Temps de l'intervention">
          @for (t of tabs; track t.path) { <a [routerLink]="t.path" routerLinkActive="bl-tab--on" class="bl-tab"><mc-icon [name]="t.icon" aria-hidden="true"></mc-icon>{{ t.label }}</a> }
        </nav>
        <router-outlet />
      }
    </div>
    @if (cancelling()) {
      <app-confirm-modal title="Annuler cette intervention ?" confirmLabel="Annuler l'intervention" [busy]="reason().trim().length < 3 || state.busy()" (confirmed)="cancel()" (cancelled)="cancelling.set(false)">
        <label class="adm-field"><span>Motif <span class="req">*</span></span><input class="adm-input" placeholder="Ex. Patient fébrile" [value]="reason()" (input)="reason.set($any($event.target).value)" /></label>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InterventionComponent {
  /** Identifiant de l'intervention (paramètre de route). */
  readonly id = input.required<string>();

  protected readonly state = inject(SurgeryState);
  private readonly router = inject(Router);
  private readonly api = inject(BlocService);

  protected readonly s = this.state.surgery;
  protected readonly tabs = [
    { path: 'preparation', label: 'Préparation', icon: 'checklist' },
    { path: 'checklist', label: 'Check-list sécurité', icon: 'verified_user' },
    { path: 'anesthesie', label: 'Anesthésie et réveil', icon: 'monitor_heart' },
    { path: 'compte-rendu', label: 'Compte rendu', icon: 'description' },
  ];
  protected readonly cancelling = signal(false);
  protected readonly reason = signal('');
  protected readonly canCancel = computed(() => this.state.canEdit() && ['Programmée', 'Patient préparé'].includes(this.s()?.status ?? ''));

  constructor() {
    effect(() => {
      const id = Number(this.id());
      this.state.load(id).subscribe({
        next: (op) => {
          const base = `/bloc/intervention/${id}`;
          if (this.router.url.split('?')[0].replace(/\/$/, '') === base) void this.router.navigate([base, entryTab(op.status)], { replaceUrl: true });
        },
        error: () => void this.router.navigate(['/bloc/planning']),
      });
    });
  }

  protected tone(status: SurgeryStatus): { bg: string; fg: string } {
    return SURGERY_TONE[status];
  }

  protected cancel(): void {
    this.state.run((id) => this.api.cancel(id, this.reason().trim()), 'Intervention annulée.', () => {
      this.cancelling.set(false);
      this.reason.set('');
    });
  }

}
