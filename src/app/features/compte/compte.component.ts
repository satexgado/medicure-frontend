import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { GuideService } from '../../core/guide/guide.service';
import { PreferencesService } from '../../core/preferences/preferences.service';
import { ThemeChoice, ThemeService } from '../../core/theme/theme.service';
import { DensityService } from '../../core/density/density.service';
import { DensitySwitchComponent } from '../../shared/ui/density-switch/density-switch.component';
import { AuthService, SavedDevice } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { errorText } from '../../core/utils/http-error.util';
import { NavModel } from '../../layout/shell/nav-model.service';
import { ConfirmModalComponent } from '../../shared/ui/confirm-modal/confirm-modal.component';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Mon compte : changer son mot de passe (obligatoire s'il est provisoire) et gérer les appareils enregistrés. */
@Component({
  imports: [IconComponent, RouterLink, ConfirmModalComponent, DensitySwitchComponent],
  selector: 'app-compte',
  template: `
    <div class="page">
      <div class="page__head"><div><span class="page__eyebrow">{{ auth.user()?.name }} · {{ auth.user()?.login }}</span><h1 class="page__title">Mon compte</h1></div></div>
      @if (mandatory) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="warning" aria-hidden="true"></mc-icon>Votre mot de passe est provisoire : choisissez-en un nouveau pour accéder à l'application.</div>
      }
      @if (!mandatory) {
        <section class="panel bl-stack" aria-labelledby="cp-space">
          <strong id="cp-space" class="bl-h2">Mon espace</strong>
          <p class="adm-muted cp-lead">Ces réglages sont enregistrés sur <strong>votre compte</strong> : vous les retrouvez à l’identique sur l’ordinateur de l’accueil, sur votre téléphone ou sur un poste de garde. Ils ne changent jamais vos droits.</p>

          <div class="adm-field">
            <span id="cp-theme">Apparence</span>
            <div class="segmented" role="group" aria-labelledby="cp-theme">
              @for (t of themes; track t.value) {
                <button type="button" [class.segmented--on]="theme.choice() === t.value" [attr.aria-pressed]="theme.choice() === t.value" (click)="theme.set(t.value)">{{ t.label }}</button>
              }
            </div>
          </div>

          <div class="adm-field">
            <span id="cp-density">Confort d’affichage</span>
            <mc-density-switch scope="account" label="Confort d’affichage sur mon compte" />
            <small class="adm-muted"><strong>Dense</strong> : plus de lignes à l’écran, pour la souris. <strong>Grand</strong> : texte et boutons agrandis pour les gants, une tablette de salle ou une pièce très lumineuse. Ce choix suit votre compte sur tous vos appareils.</small>
          </div>

          <div class="adm-field">
            <span id="cp-density-device">Sur cet appareil</span>
            <mc-density-switch scope="device" [inherit]="true" label="Confort d’affichage sur cet appareil" />
            <small class="adm-muted">Une tablette de salle peut rester en « Grand » quel que soit le compte qui s’y connecte ; « Comme mon compte » suit votre choix ci-dessus.@if (!density.compactUsable) { <span> Sur écran tactile, « Dense » est ignoré : les boutons gardent leur taille tactile.</span> }</small>
          </div>

          <label class="adm-field">
            <span>Ouvrir l’application sur</span>
            <select class="select" [value]="landing()" (change)="setLanding($any($event.target).value)">
              <option value="">L’accueil</option>
              @for (o of landingChoices(); track o.path) { <option [value]="o.path" [selected]="o.path === landing()">{{ o.group }} · {{ o.label }}</option> }
            </select>
            <small class="adm-muted">À la connexion, vous arrivez directement sur cet écran ; le lien « Accueil » du menu mène toujours à l’accueil.</small>
          </label>

          <div class="adm-field">
            <span>Accueil, écrans épinglés</span>
            <div class="cp-row">
              <a class="btn btn--secondary" routerLink="/" [queryParams]="{ personnaliser: 1 }"><mc-icon name="tune" aria-hidden="true"></mc-icon>Personnaliser mon accueil</a>
              <small class="adm-muted">{{ pinCount() ? pinCount() + ' écran(s) épinglé(s)' : 'Aucun écran épinglé' }} · ordre et blocs masqués réglés depuis l’accueil.</small>
            </div>
          </div>

          <label class="cp-check">
            <input type="checkbox" [checked]="guide.enabled()" (change)="guide.set($any($event.target).checked)" />
            <span><strong>Mode découverte</strong><small class="adm-muted"> : carte « Votre première journée » (gestes cochés d’après ce que vous avez fait) et pastilles numérotées.</small></span>
          </label>

          <div class="adm-field">
            <span>Mémoire des écrans</span>
            <div class="cp-row">
              <button type="button" class="btn btn--secondary" [disabled]="!viewCount()" (click)="forgetViews()">Oublier mes filtres mémorisés</button>
              <small class="adm-muted">{{ viewCount() ? viewCount() + ' écran(s) retrouvé(s) tel que vous l’avez laissé (étendue du parcours, file du laboratoire…).' : 'Aucun filtre mémorisé.' }}</small>
            </div>
          </div>

          <div class="bl-row-end"><button type="button" class="btn btn--ghost" (click)="confirmReset.set(true)">Rétablir tous mes réglages</button></div>
        </section>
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
    @if (confirmReset()) {
      <app-confirm-modal title="Rétablir tous mes réglages ?" confirmLabel="Rétablir" [busy]="busy()" (confirmed)="resetAll()" (cancelled)="confirmReset.set(false)">
        Apparence, confort d’affichage (aussi sur cet appareil), écrans épinglés, disposition de l’accueil, écran de démarrage et filtres mémorisés reviennent aux valeurs de votre profil, sur tous vos appareils. Vos droits et votre mot de passe ne changent pas.
      </app-confirm-modal>
    }
  `,
  styles: `
    .cp-lead, .cp-row small { margin: 0; }
    .adm-field .segmented { align-self: flex-start; }
    .cp-row { display: flex; align-items: center; gap: var(--space-3); flex-wrap: wrap; }
    .cp-check { display: flex; align-items: flex-start; gap: var(--space-2-5); cursor: pointer; }
    .cp-check input { margin-top: var(--space-1); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompteComponent {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  protected readonly density = inject(DensityService);
  protected readonly guide = inject(GuideService);
  private readonly prefs = inject(PreferencesService);
  private readonly model = inject(NavModel);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  protected readonly mandatory = inject(ActivatedRoute).snapshot.queryParamMap.has('obligatoire');
  protected readonly current = signal('');
  protected readonly next = signal('');
  protected readonly again = signal('');
  protected readonly busy = signal(false);
  protected readonly devices = signal<SavedDevice[]>([]);
  protected readonly confirmReset = signal(false);
  protected readonly themes: { value: ThemeChoice; label: string }[] = [
    { value: 'light', label: 'Clair' },
    { value: 'dark', label: 'Sombre' },
    { value: 'system', label: 'Automatique' },
  ];
  protected readonly landingChoices = this.model.landingChoices;
  protected readonly landing = computed(() => {
    const saved = this.prefs.prefs().landing ?? '';
    return this.landingChoices().some((o) => o.path === saved) ? saved : '';
  });
  protected readonly pinCount = computed(() => this.prefs.prefs().pins?.length ?? 0);
  protected readonly viewCount = computed(() => Object.keys(this.prefs.prefs().views ?? {}).length);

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

  protected setLanding(path: string): void {
    this.prefs.patch({ landing: path || null });
  }

  protected async forgetViews(): Promise<void> {
    try {
      await this.prefs.forgetViews();
      this.toast.success('Filtres mémorisés oubliés.');
    } catch {
      this.toast.error('Les filtres n’ont pas pu être oubliés. Réessayez.');
    }
  }

  protected async resetAll(): Promise<void> {
    this.busy.set(true);
    try {
      await this.prefs.resetAll();
      this.theme.set('light');
      this.density.setDevice(null);
      this.toast.success('Réglages rétablis.');
    } catch {
      this.toast.error('Les réglages n’ont pas pu être rétablis. Réessayez.');
    } finally {
      this.busy.set(false);
      this.confirmReset.set(false);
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
