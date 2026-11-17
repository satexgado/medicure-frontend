import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DemandeDrawerComponent } from './demande-drawer.component';
import { LabValidationComponent } from '../validation/validation.component';
import { Permission } from '../../../core/models/auth/permission.enum';
import { PreferencesService } from '../../../core/preferences/preferences.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { dayLong, localToday } from '../../../core/utils/time.util';
import { BOARD_ACTIONS, LabBoard, LabCard } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText, stepFor } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const REFRESH_MS = 60_000;

/** Tableau de suivi des demandes : 7 colonnes (une par statut), urgentes en tête, accès direct à l'étape suivante. */
@Component({
  imports: [PatientLinkDirective, IconComponent, DemandeDrawerComponent, LabValidationComponent],
  selector: 'app-lab-suivi',
  templateUrl: './suivi.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabSuiviComponent {
  /** Demande ouverte dans le tiroir (`?demande=`) : Retour du navigateur la ferme. */
  readonly demande = input<string>();
  /** Étape ouverte dans le tiroir (`?etape=`). */
  readonly etape = input<string>();
  /** Mode « Valider un lot » (`?lot=1`) : liste à cocher + code de signature. */
  readonly lot = input<string>();

  private readonly api = inject(LabService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly prefs = inject(PreferencesService);

  protected readonly board = signal<LabBoard | null>(null);
  protected readonly failed = signal(false);
  protected readonly urgentOnly = signal(false);
  protected readonly service = signal('');
  protected readonly prescriber = signal<number | null>(null);
  protected readonly scan = signal('');
  protected readonly today = dayLong(localToday());
  /** Filtre rapide par file (reprend les pastilles du menu) : prélever = rangs 0-1, saisir = 2-3, valider = 4. */
  protected readonly queue = signal<'collect' | 'entry' | 'validate' | null>(this.rememberedQueue());
  protected readonly counts = this.api.counts;
  protected readonly columns = computed(() => {
    const q = this.queue();
    const keep = (stage: number): boolean => !q || (q === 'collect' ? stage <= 1 : q === 'entry' ? stage === 2 || stage === 3 : stage === 4);
    return (this.board()?.columns ?? []).map((c) => ({ ...c, cards: c.cards.filter((d) => keep(d.stage)) }));
  });
  protected readonly canLot = computed(() => this.auth.hasPermission(Permission.LaboratoireValider));

  private readonly canModify = computed(() => this.auth.hasPermission(Permission.LaboratoireModifier));
  private readonly canValidate = computed(() => this.auth.hasPermission(Permission.LaboratoireValider));

  constructor() {
    this.load();
    const timer = setInterval(() => this.load(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected openDemande(code: string | null, etape?: string): void {
    void this.router.navigate([], { queryParams: { demande: code, etape: code ? (etape ?? null) : null }, queryParamsHandling: 'merge' });
  }

  protected setQueue(q: 'collect' | 'entry' | 'validate'): void {
    this.queue.update((cur) => (cur === q ? null : q));
    // La file de travail de la personne (préleveur, technicien, biologiste) se retrouve à l'ouverture, sur tous ses appareils.
    this.prefs.setView('labo:file', this.queue());
  }

  private rememberedQueue(): 'collect' | 'entry' | 'validate' | null {
    const v = this.prefs.view('labo:file');
    return v === 'collect' || v === 'entry' || v === 'validate' ? v : null;
  }

  protected openLot(open: boolean): void {
    void this.router.navigate([], { queryParams: { lot: open ? 1 : null }, queryParamsHandling: 'merge' });
    if (!open) this.load();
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
    this.openDemande(card.code, stepFor(card.stage));
  }

  /** Une étiquette scannée (ou un numéro saisi) ouvre l'écran où poursuivre la demande. */
  protected open(): void {
    const q = this.scan().trim();
    if (q.length < 2) return;
    this.api.search(q).subscribe({
      next: (found) => {
        const exact = found.find((c) => c.code.toLowerCase() === q.toLowerCase()) ?? (found.length === 1 ? found[0] : null);
        if (exact) this.openDemande(exact.code, stepFor(exact.stage));
        else if (found.length === 0) this.toast.error(`Aucune demande ne correspond à « ${q} ».`);
        else this.toast.error(`${found.length} demandes correspondent : précisez le numéro (${found.slice(0, 3).map((c) => c.code).join(', ')}…).`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
