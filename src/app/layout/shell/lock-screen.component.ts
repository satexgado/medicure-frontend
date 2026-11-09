import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { errorText } from '../../core/utils/http-error.util';

/** Session verrouillée par l'inactivité (appareil enregistré) : le mot de passe seul la rouvre, sans perdre l'écran en cours. */
@Component({
  selector: 'app-lock-screen',
  template: `
    <div class="lock" role="dialog" aria-modal="true" aria-label="Session verrouillée">
      <form class="lock__card" (submit)="$event.preventDefault(); submit()">
        <span class="material-symbols-outlined lock__icon" aria-hidden="true">lock</span>
        <h2 class="lock__title">Session verrouillée</h2>
        <p class="lock__text">{{ auth.user()?.name }} · inactivité. Saisissez votre mot de passe pour continuer.</p>
        <input class="input" type="password" autocomplete="current-password" aria-label="Mot de passe" autofocus [value]="password()" (input)="password.set($any($event.target).value)" />
        @if (error()) { <p class="lock__error" role="alert">{{ error() }}</p> }
        <button class="btn btn--primary" type="submit" [disabled]="busy() || !password()">Rouvrir la session</button>
        <button class="btn btn--ghost" type="button" (click)="auth.logout()">Se déconnecter</button>
      </form>
    </div>
  `,
  styles: `
    .lock { position: fixed; inset: 0; z-index: 100; display: grid; place-items: center; place-items: safe center; overflow-y: auto; background: rgba(10, 30, 25, 0.72); padding: 16px; }
    .lock__card { box-sizing: border-box; width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: 12px; padding: 28px; background: var(--color-surface); border-radius: 14px; text-align: center; }
    .lock__icon { font-size: 40px; color: var(--color-accent); align-self: center; }
    .lock__title { margin: 0; font-size: 20px; }
    .lock__text { margin: 0; color: var(--color-text-secondary); }
    .lock__error { margin: 0; color: var(--color-danger-text); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LockScreenComponent {
  protected readonly auth = inject(AuthService);
  protected readonly password = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    if (!this.password() || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.unlock(this.password());
      this.password.set('');
    } catch (e) {
      this.error.set(errorText(e, 'Mot de passe incorrect.'));
    } finally {
      this.busy.set(false);
    }
  }
}
