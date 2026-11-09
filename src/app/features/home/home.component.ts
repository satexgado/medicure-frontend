import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-home',
  template: `
    <h1 class="text-3xl">Bonjour {{ auth.user()?.name }}</h1>
    <p>{{ auth.user()?.fonction }} · {{ auth.user()?.roles?.join(', ') }}</p>
    <p>Les écrans de votre profil apparaîtront dans le menu au fur et à mesure de leur mise en service.</p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeComponent {
  protected readonly auth = inject(AuthService);
}
