import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalService } from '../data/portal.service';

/** Activation de l'accès d'un accompagnant : le numéro et le code remis au guichet, puis le mot de passe choisi. L'accompagnant n'accède jamais aux résultats. */
@Component({
  selector: 'app-portail-accompagnant',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pt-auth">
      <div class="pt-brand"><span class="pt-brand__logo">M</span><span><strong>Polyclinique Hèrè</strong><small>Accès accompagnant</small></span></div>
      <h1 class="pt-auth__title">Activer mon accès</h1>
      <p class="pt-muted">Le patient vous a invité(e) et le guichet a confirmé votre identité. Saisissez votre numéro, le code remis au guichet et choisissez un mot de passe.</p>
      <form class="pt-form" (submit)="$event.preventDefault(); submit()">
        <label class="pt-field"><span>Votre numéro de téléphone</span>
          <input class="pt-input" type="tel" inputmode="tel" autocomplete="tel" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
        <label class="pt-field"><span>Code remis au guichet</span>
          <input class="pt-input pt-input--code" placeholder="Ex. 4K7-29P" autocomplete="off" [value]="code()" (input)="code.set($any($event.target).value)" /></label>
        <label class="pt-field"><span>Choisissez un mot de passe</span>
          <input class="pt-input" type="password" autocomplete="new-password" [value]="password()" (input)="password.set($any($event.target).value)" /></label>
        @if (error()) { <p class="pt-error" role="alert">{{ error() }}</p> }
        <button class="pt-btn pt-btn--primary" type="submit" [disabled]="busy() || !valid()">Activer et me connecter</button>
      </form>
      <a class="pt-link pt-link--muted" routerLink="/portail/connexion">Retour à la connexion</a>
    </main>
  `,
})
export class PortailAccompagnantComponent {
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly phone = signal('');
  protected readonly code = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly valid = computed(() => this.phone().replace(/\D/g, '').length >= 6 && this.code().replace(/[^A-Za-z0-9]/g, '').length === 6 && this.password().length >= 8);

  protected async submit(): Promise<void> {
    if (this.busy() || !this.valid()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.portal.activateCompanion(this.phone(), this.code(), this.password());
      await this.router.navigate(['/portail/rdv']);
    } catch (e) {
      this.error.set(errorText(e, 'Activation impossible. Vérifiez le code ou demandez-en un nouveau au guichet.'));
      this.toast.dismiss();
    } finally {
      this.busy.set(false);
    }
  }
}
