import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ErOptions, Registration } from '../data/er.model';
import { ErService } from '../data/er.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Enregistrement rapide : aucun champ obligatoire, gros boutons ; l'identité se complète plus tard. */
@Component({
  imports: [IconComponent],
  selector: 'app-er-arrival',
  templateUrl: './arrivee.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArriveeComponent {
  private readonly api = inject(ErService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly options = signal<ErOptions | null>(null);
  protected readonly known = signal(false);
  protected readonly form = signal<Registration>({});
  protected readonly busy = signal(false);

  constructor() {
    this.api.options().subscribe({ next: (o) => this.options.set(o), error: () => undefined });
  }

  /** Un second clic sur la même valeur la retire : tout reste facultatif. */
  protected pick(key: keyof Registration, value: string): void {
    this.form.update((f) => ({ ...f, [key]: f[key] === value ? undefined : value }));
  }

  protected setName(value: string): void {
    this.form.update((f) => ({ ...f, name: value }));
  }

  protected sexes(o: ErOptions): { code: string; label: string }[] {
    return Object.entries(o.sexes).map(([code, label]) => ({ code, label }));
  }

  protected save(): void {
    if (this.busy()) return;
    this.busy.set(true);
    const body = { ...this.form(), name: this.known() ? this.form().name : undefined };
    this.api.register(body).subscribe({
      next: (v) => {
        this.busy.set(false);
        this.toast.success('Arrivée enregistrée.');
        void this.router.navigate(['/urgences/triage', v.id]);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
