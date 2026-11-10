import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { dayLong, localToday } from '../../../core/utils/time.util';
import { Closing } from '../data/cash.model';
import { CashService } from '../data/cash.service';
import { fcfa, signed, toAmount } from '../data/cash.util';
import { RouterLink } from '@angular/router';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { MissingRightComponent } from '../../../shared/ui/missing-right/missing-right.component';

/** Clôture de caisse : totaux par mode, fond de caisse, espèces comptées, écart justifié ; la clôture verrouille la journée. */
@Component({
  imports: [IconComponent, RouterLink, ConfirmModalComponent, MissingRightComponent],
  selector: 'app-cash-cloture',
  templateUrl: './cloture.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CashClotureComponent {
  private readonly api = inject(CashService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly signed = signed;
  protected readonly today = dayLong(localToday());
  protected readonly closing = signal<Closing | null>(null);
  protected readonly counted = signal('');
  protected readonly justification = signal('');
  protected readonly busy = signal(false);
  /** Confirmation du geste irréversible : la modale nomme ses conséquences chiffrées. */
  protected readonly confirmOpen = signal(false);

  protected readonly canClose = computed(() => this.auth.hasPermission(Permission.CashCloseDay));
  protected readonly locked = computed(() => this.closing()?.day.locked ?? false);
  protected readonly countedValue = computed(() => (this.counted() === '' ? null : toAmount(this.counted())));
  protected readonly gap = computed(() => {
    const c = this.closing();
    const counted = this.locked() ? c?.counted ?? null : this.countedValue();
    return c && counted !== null ? counted - c.expected_cash : null;
  });
  protected readonly needJustification = computed(() => !this.locked() && this.gap() !== null && this.gap() !== 0);
  protected readonly ready = computed(() =>
    !this.locked() && !this.busy() && this.countedValue() !== null && (!this.needJustification() || this.justification().trim().length > 3) && (this.closing()?.pending ?? 0) === 0);

  constructor() {
    this.api.closing().subscribe({
      next: (c) => {
        this.closing.set(c);
        this.api.day.set(c.day);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected close(): void {
    const counted = this.countedValue();
    if (counted === null || !this.ready()) return;
    this.confirmOpen.set(false);
    this.busy.set(true);
    this.api.close({ counted, justification: this.justification().trim() || undefined }).subscribe({
      next: (c) => {
        this.busy.set(false);
        this.closing.set(c);
        this.api.day.set(c.day);
        this.toast.success('Journée clôturée et verrouillée.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
