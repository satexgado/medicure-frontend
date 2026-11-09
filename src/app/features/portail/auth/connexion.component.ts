import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Connexion du patient : numéro de téléphone et mot de passe ; « mot de passe oublié » renvoie au guichet ou au secrétariat. */
@Component({
  selector: 'app-portail-connexion',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pt-auth">
      <div class="pt-brand"><span class="pt-brand__logo">M</span><span><strong>Polyclinique Hèrè</strong><small>Votre espace patient</small></span></div>
      <h1 class="pt-auth__title">Se connecter</h1>
      <form class="pt-form" (submit)="$event.preventDefault(); submit()">
        <label class="pt-field"><span>Numéro de téléphone</span>
          <input class="pt-input" type="tel" inputmode="tel" autocomplete="tel" placeholder="76 12 34 56" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
        <label class="pt-field"><span>Mot de passe</span>
          <input class="pt-input" type="password" autocomplete="current-password" [value]="password()" (input)="password.set($any($event.target).value)" /></label>
        <label class="pt-check"><input type="checkbox" [checked]="remember()" (change)="remember.set($any($event.target).checked)" /> Enregistrer cet appareil (30 jours) — seulement sur votre téléphone personnel</label>
        @if (error()) { <p class="pt-error" role="alert">{{ error() }}</p> }
        <button class="pt-btn pt-btn--primary" type="submit" [disabled]="busy() || !phone().trim() || !password()">Se connecter</button>
      </form>
      <button class="pt-link" type="button" [attr.aria-expanded]="forgot()" (click)="forgot.set(!forgot())">Mot de passe oublié ?</button>
      @if (forgot()) {
        <section class="pt-card pt-help">
          <div><mc-icon name="support_agent" aria-hidden="true"></mc-icon>
            <span>Venez au guichet avec une pièce d'identité : l'agent vous remet un code pour choisir un nouveau mot de passe.</span></div>
          <a class="pt-btn pt-btn--secondary" routerLink="/portail/mot-de-passe">J'ai un code</a>
        </section>
      }
      <a class="pt-link pt-link--muted" routerLink="/portail/inscription">Pas encore de compte ? <b>Créer un compte</b></a>
      <a class="pt-link pt-link--muted" routerLink="/portail/accompagnant">Accompagnant d'un patient ? <b>Activer mon accès</b></a>
    </main>
  `,
})
export class PortailConnexionComponent {
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly forgot = signal(false);
  protected readonly remember = signal(false);
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.portal.login(this.phone(), this.password(), this.remember());
      await this.router.navigate([this.portal.user()?.companion ? '/portail/rdv' : '/portail']);
    } catch (e) {
      this.error.set(errorText(e, 'Connexion impossible. Réessayez.'));
      this.toast.dismiss();
    } finally {
      this.busy.set(false);
    }
  }
}
