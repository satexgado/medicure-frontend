import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { LabCard, LabLabel } from '../data/lab.model';
import { LabService } from '../data/lab.service';
import { errorText } from '../data/lab.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Prélèvements : demandes à prélever puis à réceptionner, aperçu des étiquettes de tube. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-lab-prelevements',
  templateUrl: './prelevements.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabPrelevementsComponent {
  private readonly api = inject(LabService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  /** Demande ouverte depuis le tableau ou une étiquette scannée (?code=DEM-…). */
  readonly code = input<string>();
  /** Étape du tiroir de demande : une seule demande (`code`), sans en-tête ni sélecteur. */
  readonly embedded = input(false);
  /** Une étape a avancé : le tiroir relit la demande. */
  readonly changed = output<void>();

  protected readonly cards = signal<LabCard[] | null>(null);
  protected readonly picked = signal<string | null>(null);
  protected readonly labels = signal<LabLabel[]>([]);
  protected readonly busy = signal(false);
  protected readonly canModify = computed(() => this.auth.hasPermission(Permission.LaboratoireModifier));

  protected readonly current = computed<LabCard | null>(() => {
    const list = this.cards() ?? [];
    const wanted = this.picked() ?? this.code();
    // Dans le tiroir, jamais une autre demande par défaut.
    return list.find((c) => c.code === wanted) ?? (this.embedded() ? null : (list[0] ?? null));
  });

  constructor() {
    this.load();
    effect(() => {
      const code = this.current()?.code;
      untracked(() => {
        if (code) this.api.labels(code).subscribe({ next: (l) => this.labels.set(l), error: () => this.labels.set([]) });
        else this.labels.set([]);
      });
    });
  }

  private load(): void {
    if (this.embedded()) {
      const code = this.code();
      if (!code) return;
      this.api.detail(code).subscribe({ next: (d) => { this.cards.set([d]); this.api.refreshCounts(); }, error: () => this.cards.set([]) });
      return;
    }
    this.api.collections().subscribe({
      next: (l) => {
        this.cards.set(l);
        this.api.refreshCounts();
      },
      error: () => this.cards.set([]),
    });
  }

  protected select(card: LabCard): void {
    this.picked.set(card.code);
  }

  protected printLabels(card: LabCard): void {
    this.picked.set(card.code);
    this.api.labelsPrinted(card.code).subscribe({ error: () => undefined });
    // Le temps d'afficher l'aperçu de la bonne demande, puis boîte d'impression du navigateur (seules les étiquettes sortent).
    setTimeout(() => window.print(), 250);
  }

  protected collected(card: LabCard): void {
    this.step(this.api.collected(card.code), card, 'Prélèvement enregistré');
  }

  protected received(card: LabCard): void {
    this.step(this.api.received(card.code), card, 'Échantillon reçu');
  }

  private step(call: ReturnType<LabService['collected']>, card: LabCard, message: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    call.subscribe({
      next: (updated) => {
        this.picked.set(card.code);
        this.toast.success(`${message} à ${updated.status === 'Échantillon reçu' ? updated.received_at : updated.collected_at}.`);
        this.busy.set(false);
        this.load();
        this.changed.emit();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
        this.load();
      },
    });
  }
}
