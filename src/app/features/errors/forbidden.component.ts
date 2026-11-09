import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink],
  template: `
    <h1 class="text-2xl">Accès refusé</h1>
    <p>Votre profil n'a pas les droits nécessaires pour cet écran.</p>
    <a class="btn btn--secondary" routerLink="/">Retour à l'accueil</a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForbiddenComponent {}
