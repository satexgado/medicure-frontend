import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalService } from '../data/portal.service';

/** Mot de passe oublié, sans courrier : le numéro, le code remis au guichet (pièce d'identité vue) et le nouveau mot de passe. */
@Component({
  selector: 'app-portail-mot-de-passe',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pt-auth">
      <div class="pt-brand"><span class="pt-brand__logo">M</span><span><strong>Polyclinique Hèrè</strong><small>Nouveau mot de passe</small></span></div>
      <h1 class="pt-auth__title">Choisir un nouveau mot de passe</h1>
      <p class="pt-muted">Le code vous est remis au guichet après contrôle de votre pièce d'identité. Il ne sert qu'une fois.</p>
      <form class="pt-form" (submit)="$event.preventDefault(); submit()">
        <label class="pt-field"><span>Votre numéro de téléphone</span>
          <input class="pt-input" type="tel" inputmode="tel" autocomplete="tel" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
        <label class="pt-field"><span>Code remis au guichet</span>
          <input class="pt-input pt-input--code" placeholder="Ex. 4K7-29P" autocomplete="off" [value]="code()" (input)="code.set($any($event.target).value)" /></label>
        <label class="pt-field"><span>Nouveau mot de passe (10 caractères au minimum)</span>
          <input class="pt-input" type="password" autocomplete="new-password" [value]="password()" (input)="password.set($any($event.target).value)" /></label>
        @if (error()) { <p class="pt-error" role="alert">{{ error() }}</p> }
        <button class="pt-btn pt-btn--primary" type="submit" [disabled]="busy() || !valid()">Enregistrer</button>
      </form>
      <a class="pt-link pt-link--muted" routerLink="/portail/connexion">Retour à la connexion</a>
    </main>
  `,
})
export class PortailMotDePasseComponent {
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly phone = signal('');
  protected readonly code = signal('');
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);
  protected readonly valid = computed(() => this.phone().replace(/\D/g, '').length >= 6 && this.code().replace(/[^A-Za-z0-9]/g, '').length === 6 && this.password().length >= 10);

  protected async submit(): Promise<void> {
    if (!this.valid() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.portal.resetPassword(this.phone(), this.code(), this.password());
      this.toast.success('Mot de passe changé. Connectez-vous avec le nouveau.');
      await this.router.navigate(['/portail/connexion']);
    } catch (e) {
      this.error.set(errorText(e, 'Code invalide ou expiré. Demandez-en un nouveau au guichet.'));
      this.toast.dismiss();
    } finally {
      this.busy.set(false);
    }
  }
}
