import { computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { errorText } from '../../../../core/utils/http-error.util';

/**
 * Socle des pages Référentiels : l'état de la page vient du serveur (chaque action renvoie l'état complet), les droits viennent des permissions du module,
 * et un refus de règle (422) s'affiche tel quel dans une notification. Les pages n'ont donc aucune règle métier à recopier.
 */
export abstract class RefPage<T> {
  protected readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly data = signal<T | null>(null);
  readonly busy = signal(false);
  readonly canCreate = computed(() => this.auth.hasPermission(Permission.ReferentielsCreer));
  readonly canEdit = computed(() => this.auth.hasPermission(Permission.ReferentielsModifier));
  readonly canValidate = computed(() => this.auth.hasPermission(Permission.ReferentielsValider));

  protected abstract fetch(): Observable<T>;

  protected load(): void {
    this.fetch().subscribe({ next: (d) => this.data.set(d), error: (e) => this.toast.error(errorText(e)) });
  }

  /** Lance une action ; en cas de succès l'état renvoyé remplace celui de la page, en cas de refus le motif du serveur s'affiche. */
  protected act(call: Observable<T>, success: string, done?: () => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    call.subscribe({
      next: (d) => { this.busy.set(false); this.data.set(d); this.toast.success(success); done?.(); },
      error: (e) => { this.busy.set(false); this.toast.error(errorText(e)); this.load(); },
    });
  }

  /** Valeur saisie dans un champ (événement `change` ou `input`). */
  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLSelectElement).value;
  }
}
