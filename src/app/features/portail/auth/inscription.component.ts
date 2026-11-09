import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorText } from '../../../core/utils/http-error.util';
import { parseFrenchDate } from '../data/portal-date.util';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Inscription en trois étapes : compte (téléphone, mot de passe), identité (nom, prénom, naissance), bienvenue. */
@Component({
  selector: 'app-portail-inscription',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="pt-auth">
      <div class="pt-brand"><span class="pt-brand__logo">M</span><span><strong>Polyclinique Hèrè</strong><small>Votre espace patient</small></span></div>
      <div class="pt-steps" aria-hidden="true">@for (i of [0, 1, 2]; track i) { <span [class.pt-steps__on]="i <= step()"></span> }</div>
      <h1 class="pt-auth__title">{{ titles[step()] }}</h1>

      @switch (step()) {
        @case (0) {
          <label class="pt-field"><span>Numéro de téléphone</span>
            <input class="pt-input" type="tel" inputmode="tel" autocomplete="tel" placeholder="76 12 34 56" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
          <label class="pt-field"><span>Mot de passe</span>
            <input class="pt-input" type="password" autocomplete="new-password" placeholder="6 caractères au moins" [value]="password()" (input)="password.set($any($event.target).value)" /></label>
        }
        @case (1) {
          <label class="pt-field"><span>Nom</span>
            <input class="pt-input" autocomplete="family-name" [value]="nom()" (input)="nom.set($any($event.target).value)" /></label>
          <label class="pt-field"><span>Prénom</span>
            <input class="pt-input" autocomplete="given-name" [value]="prenom()" (input)="prenom.set($any($event.target).value)" /></label>
          <label class="pt-field"><span>Date de naissance</span>
            <input class="pt-input" inputmode="numeric" placeholder="JJ/MM/AAAA" [value]="dob()" (input)="dob.set($any($event.target).value)" /></label>
        }
        @default {
          <div class="pt-done"><span class="pt-done__icon"><mc-icon name="check" aria-hidden="true"></mc-icon></span>
            <p>Bienvenue {{ prenom() }}. Vous pouvez déjà prendre rendez-vous.</p></div>
          <div class="pt-note"><mc-icon name="badge" aria-hidden="true"></mc-icon>
            <span>Pour voir vos résultats, faites vérifier votre identité au guichet. On vous remettra un code d'activation.</span></div>
        }
      }
      @if (error()) { <p class="pt-error" role="alert">{{ error() }}</p> }
      <button class="pt-btn pt-btn--primary" type="button" [disabled]="!ok() || busy()" (click)="next()">{{ step() === 2 ? "Aller à l'accueil" : 'Continuer' }}</button>
      @if (step() === 0) { <a class="pt-link" routerLink="/portail/connexion">J'ai déjà un compte</a> }
    </main>
  `,
})
export class PortailInscriptionComponent {
  private readonly portal = inject(PortalService);
  private readonly router = inject(Router);

  protected readonly titles = ['Créez votre compte', 'Qui êtes-vous ?', 'Votre compte est créé'];
  protected readonly step = signal(0);
  protected readonly phone = signal('');
  protected readonly password = signal('');
  protected readonly nom = signal('');
  protected readonly prenom = signal('');
  protected readonly dob = signal('');
  protected readonly error = signal('');
  protected readonly busy = signal(false);

  /** Miroir des règles du serveur (qui reste seul juge) : ne sert qu'à activer le bouton. */
  protected readonly ok = computed(() => {
    switch (this.step()) {
      case 0: return this.phone().replace(/\D/g, '').length >= 8 && this.password().length >= 6;
      case 1: return this.nom().trim().length >= 2 && this.prenom().trim().length >= 2 && parseFrenchDate(this.dob()) !== '';
      default: return true;
    }
  });

  protected async next(): Promise<void> {
    if (!this.ok() || this.busy()) return;
    this.error.set('');
    if (this.step() === 0) return this.step.set(1);
    if (this.step() === 2) return void (await this.router.navigate(['/portail']));

    this.busy.set(true);
    try {
      await this.portal.register({
        phone: this.phone(), password: this.password(), nom: this.nom().trim(), prenom: this.prenom().trim(), date_naissance: parseFrenchDate(this.dob()),
      });
      this.step.set(2);
    } catch (e) {
      this.error.set(errorText(e, "L'inscription a échoué. Réessayez."));
      // Un numéro déjà pris se corrige à la première étape.
      if (/numéro|téléphone/i.test(this.error())) this.step.set(0);
    } finally {
      this.busy.set(false);
    }
  }
}
