import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toAmount, fcfa } from '../../caisse/data/cash.util';
import { FieldStore } from '../data/field.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Encaissement sur place de la part du patient : espèces (monnaie à rendre) ou paiement mobile (confirmé ensuite par la caisse). */
@Component({
  selector: 'app-encaisser',
  imports: [IconComponent, RouterLink],
  templateUrl: './encaisser.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncaisserComponent {
  protected readonly store = inject(FieldStore);
  private readonly router = inject(Router);

  protected readonly fcfa = fcfa;
  protected readonly cur = this.store.cur;
  protected readonly mode = signal('Espèces');
  protected readonly received = signal('');
  protected readonly phone = signal('');
  protected readonly busy = signal(false);

  protected readonly kind = computed(() => this.store.modes().find((m) => m.label === this.mode())?.kind ?? 'cash');
  /** Part du patient : calculée par la caisse (couverture comprise) ; hors ligne, total brut estimé. */
  protected readonly due = computed(() => {
    const v = this.cur();
    return v ? (v.quote?.due ?? v.estimate ?? 0) : 0;
  });
  protected readonly estimated = computed(() => !!this.cur() && !this.cur()?.quote);
  protected readonly amountReceived = computed(() => toAmount(this.received()));
  protected readonly change = computed(() => this.amountReceived() - this.due());
  protected readonly quick = computed(() => [...new Set([this.due(), 5000, 10000])].filter((n) => n > 0));
  /** Patient couvert et part pas encore calculée par la caisse (fiche non envoyée) : on n'encaisse pas un montant brut. */
  protected readonly waitingQuote = computed(() => this.estimated() && !!this.cur()?.coverage_label);
  protected readonly canPay = computed(() => {
    if (this.waitingQuote()) return false;
    const phoneOk = this.phone().replace(/\D/g, '').length >= 8;
    return !this.busy() && this.due() > 0 && (this.kind() === 'cash' ? this.amountReceived() >= this.due() : phoneOk);
  });

  constructor() {
    // Le numéro du patient est proposé pour le paiement mobile.
    effect(() => {
      const v = this.cur();
      if (v && !this.phone()) this.phone.set(v.patient.phone);
    });
  }

  protected setMode(label: string): void {
    this.mode.set(label);
  }

  protected async pay(): Promise<void> {
    const v = this.cur();
    if (!v || !this.canPay()) return;
    this.busy.set(true);
    await this.store.pay(v, this.mode(), this.kind(), this.amountReceived(), this.phone());
    this.busy.set(false);
  }

  /** Visite suivante de la tournée. */
  protected next(): void {
    const n = this.store.visits().find((v) => v.status !== 'Réalisée');
    if (n) this.store.select(n.id);
    void this.router.navigate(['/soignant/tournee']);
  }
}
