import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemandeDrawerComponent } from './demande-drawer.component';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { dayLong, localToday } from '../../../core/utils/time.util';
import { BOARD_ACTIONS, LabBoard, LabCard } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText, screenFor } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const REFRESH_MS = 60_000;

/** Tableau de suivi des demandes : 7 colonnes (une par statut), urgentes en tête, accès direct à l'étape suivante. */
@Component({
  imports: [PatientLinkDirective, IconComponent, DemandeDrawerComponent],
  selector: 'app-lab-suivi',
  templateUrl: './suivi.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabSuiviComponent {
  /** Demande ouverte dans le tiroir (`?demande=`) : Retour du navigateur la ferme. */
  readonly demande = input<string>();

  private readonly api = inject(LabService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly board = signal<LabBoard | null>(null);
  protected readonly failed = signal(false);
  protected readonly urgentOnly = signal(false);
  protected readonly service = signal('');
  protected readonly prescriber = signal<number | null>(null);
  protected readonly scan = signal('');
  protected readonly today = dayLong(localToday());

  private readonly canModify = computed(() => this.auth.hasPermission(Permission.LaboratoireModifier));
  private readonly canValidate = computed(() => this.auth.hasPermission(Permission.LaboratoireValider));

  constructor() {
    this.load();
    const timer = setInterval(() => this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected openDemande(code: string | null): void {
    void this.router.navigate([], { queryParams: { demande: code }, queryParamsHandling: 'merge' });
  }

  protected load(): void {
    this.api.board({ urgent: this.urgentOnly(), service: this.service() || undefined, practitioner_id: this.prescriber() ?? undefined }).subscribe({
      next: (b) => {
        this.board.set(b);
        this.failed.set(false);
        this.api.refreshCounts();
      },
      error: () => this.failed.set(true),
    });
  }

  protected toggleUrgent(): void {
    this.urgentOnly.update((v) => !v);
    this.load();
  }

  protected setService(value: string): void {
    this.service.set(value);
    this.load();
  }

  protected setPrescriber(value: string): void {
    this.prescriber.set(value ? Number(value) : null);
    this.load();
  }

  protected action(card: LabCard): string {
    const label = BOARD_ACTIONS[card.stage];
    if (!label) return '';
    return card.stage <= 3 ? (this.canModify() ? label : '') : this.canValidate() ? label : '';
  }

  protected run(card: LabCard): void {
    if (card.stage === 5) {
      this.api.transmit(card.code).subscribe({
        next: () => {
          this.toast.success(`${card.patient.nom_complet} : résultats transmis au médecin.`);
          this.load();
        },
        error: (e) => this.toast.error(errorText(e)),
      });
      return;
    }
    void this.router.navigate(['/laboratoire', screenFor(card.stage)], { queryParams: { code: card.code } });
  }

  /** Une étiquette scannée (ou un numéro saisi) ouvre l'écran où poursuivre la demande. */
  protected open(): void {
    const q = this.scan().trim();
    if (q.length < 2) return;
    this.api.search(q).subscribe({
      next: (found) => {
        const exact = found.find((c) => c.code.toLowerCase() === q.toLowerCase()) ?? (found.length === 1 ? found[0] : null);
        if (exact) void this.router.navigate(['/laboratoire', screenFor(exact.stage)], { queryParams: { code: exact.code } });
        else if (found.length === 0) this.toast.error(`Aucune demande ne correspond à « ${q} ».`);
        else this.toast.error(`${found.length} demandes correspondent : précisez le numéro (${found.slice(0, 3).map((c) => c.code).join(', ')}…).`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
