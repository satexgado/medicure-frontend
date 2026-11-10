import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ChoicesService } from '../../../core/services/choices.service';
import { NursingStore } from '../data/nursing.store';
import { HelpTipComponent } from '../../../shared/ui/help-tip/help-tip.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Transmissions ciblées : lecture de celles des équipes précédentes, saisie d'une nouvelle pour l'équipe suivante. */
@Component({
  imports: [PatientLinkDirective, IconComponent, HelpTipComponent],
  selector: 'app-transmissions',
  templateUrl: './transmissions.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransmissionsComponent {
  protected readonly store = inject(NursingStore);
  private readonly auth = inject(AuthService);

  private readonly choices = inject(ChoicesService);
  protected readonly cibles = computed(() => this.choices.nursing().cibles);
  protected readonly canWrite = computed(() => this.auth.hasPermission(Permission.DossierMedicalModifier));
  /** Patient demandé (écran « Patient ») ; intégré : pas de sélecteur, liste limitée à ce patient. */
  readonly patient = input<string>();
  readonly embedded = input(false);
  private readonly picked = signal<string | null>(null);
  protected readonly code = computed(() => this.picked() ?? this.patient() ?? this.store.patients()[0]?.code ?? null);
  protected readonly shown = computed(() => (this.embedded() ? this.store.transmissions().filter((t) => t.patient.code === this.code()) : this.store.transmissions()));
  protected readonly cible = linkedSignal(() => this.cibles()[0] ?? '');
  protected readonly text = signal('');
  protected readonly busy = signal(false);
  protected readonly canSend = computed(() => this.text().trim().length >= 2 && !!this.code() && !this.busy());

  constructor() {
    void this.store.loadPatients();
    void this.store.loadTransmissions();
    void this.store.loadTasks();
  }

  protected choose(code: string): void {
    this.picked.set(code);
  }

  protected async send(): Promise<void> {
    const code = this.code();
    const patient = this.store.patients().find((p) => p.code === code);
    if (!code || !patient || !this.canSend()) return;
    this.busy.set(true);
    const ok = await this.store.saveTransmission(code, patient.nom_complet, this.cible(), this.text().trim());
    this.busy.set(false);
    if (ok) this.text.set('');
  }
}
