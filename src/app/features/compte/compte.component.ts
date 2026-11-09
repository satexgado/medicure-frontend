import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService, SavedDevice } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { errorText } from '../../core/utils/http-error.util';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Mon compte : changer son mot de passe (obligatoire s'il est provisoire) et gérer les appareils enregistrés. */
@Component({
  imports: [IconComponent],
  selector: 'app-compte',
  template: `
    <div class="page">
      <div class="page__head"><div><span class="page__eyebrow">{{ auth.user()?.name }} · {{ auth.user()?.login }}</span><h1 class="page__title">Mon compte</h1></div></div>
      @if (mandatory) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon>Votre mot de passe est provisoire : choisissez-en un nouveau pour accéder à l'application.</div>
      }
      <section class="panel bl-stack" aria-label="Mot de passe">
        <strong class="bl-h2">Changer mon mot de passe</strong>
        <label class="adm-field"><span>Mot de passe actuel</span><input class="adm-input" type="password" autocomplete="current-password" [value]="current()" (input)="current.set($any($event.target).value)" /></label>
        <label class="adm-field"><span>Nouveau mot de passe (10 caractères au minimum)</span><input class="adm-input" type="password" autocomplete="new-password" [value]="next()" (input)="next.set($any($event.target).value)" /></label>
        <label class="adm-field"><span>Confirmation</span><input class="adm-input" type="password" autocomplete="new-password" [value]="again()" (input)="again.set($any($event.target).value)" /></label>
        <div class="bl-row-end"><button type="button" class="btn btn--primary" [disabled]="busy() || next().length < 10 || next() !== again() || !current()" (click)="changePassword()">Changer mon mot de passe</button></div>
        <small class="adm-muted">Changer son mot de passe révoque tous les appareils enregistrés.</small>
      </section>
      <section class="panel bl-stack" aria-label="Appareils enregistrés">
        <strong class="bl-h2">Appareils enregistrés</strong>
        @for (d of devices(); track d.id) {
          <div class="ac-report">
            <mc-icon name="devices" aria-hidden="true"></mc-icon>
            <span class="ac-grow"><strong>{{ d.label }}</strong>@if (d.current) { <small class="adm-muted"> · cet appareil</small> }<small class="adm-muted"> · utilisé le {{ d.last_used ?? '—' }} · expire le {{ d.expires }}</small></span>
            <button type="button" class="btn btn--secondary" (click)="revoke(d.id)">Révoquer</button>
          </div>
        } @empty { <p class="bl-empty adm-muted">Aucun appareil enregistré. Cochez « Enregistrer cet appareil » à la connexion pour ne pas ressaisir le code à chaque fois.</p> }
        @if (devices().length) { <div class="bl-row-end"><button type="button" class="btn btn--ghost" (click)="revokeAll()">Tout révoquer</button></div> }
      </section>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompteComponent {
  protected readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly mandatory = inject(ActivatedRoute).snapshot.queryParamMap.has('obligatoire');
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly again = signal('');
  protected readonly busy = signal(false);
  protected readonly devices = signal<SavedDevice[]>([]);

  constructor() {
    void this.load();
  }

  private async load(): Promise<void> {
    try {
      this.devices.set(await this.auth.devices());
    } catch {
      this.devices.set([]);
    }
  }

  protected async changePassword(): Promise<void> {
    this.busy.set(true);
    try {
      await this.auth.changePassword(this.current(), this.next(), this.again());
      this.current.set('');
      this.next.set('');
      this.again.set('');
      this.toast.success('Mot de passe changé. Les appareils enregistrés ont été révoqués.');
      await this.load();
      if (this.mandatory) await this.router.navigateByUrl('/');
    } catch (e) {
      this.toast.error(errorText(e, 'Le mot de passe n’a pas pu être changé.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async revoke(id: number): Promise<void> {
    this.devices.set(await this.auth.revokeDevice(id));
    this.toast.success('Appareil révoqué.');
  }

  protected async revokeAll(): Promise<void> {
    await this.auth.revokeAllDevices();
    this.devices.set([]);
    this.toast.success('Tous les appareils sont révoqués.');
  }
}
