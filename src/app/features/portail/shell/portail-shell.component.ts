import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

type Need = 'owner' | 'appointments' | 'bills';
const TABS: { path: string; label: string; icon: string; exact: boolean; need: Need }[] = [
  { path: '/portail', label: 'Accueil', icon: 'home', exact: true, need: 'owner' },
  { path: '/portail/rdv', label: 'RDV', icon: 'event', exact: false, need: 'appointments' },
  { path: '/portail/resultats', label: 'Résultats', icon: 'lab_profile', exact: false, need: 'owner' },
  { path: '/portail/factures', label: 'Factures', icon: 'receipt_long', exact: false, need: 'bills' },
  { path: '/portail/proches', label: 'Proches', icon: 'group', exact: false, need: 'owner' },
];

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart'] as const;

/** Coque du portail patient : en-tête vert (titre, retour, cloche), contenu, barre d'onglets du bas. Pensée pour le téléphone. */
@Component({
  selector: 'app-portail-shell',
  imports: [IconComponent, RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-app">
      <header class="pt-header">
        @if (back()) {
          <a class="pt-header__btn" [routerLink]="back()" aria-label="Retour"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon></a>
        }
        <h1 class="pt-header__title">{{ title() }}</h1>
        <a class="pt-header__btn pt-header__bell" routerLink="/portail/notifications" [attr.aria-label]="'Notifications, ' + portal.unread() + ' non lue(s)'">
          <mc-icon name="notifications" aria-hidden="true"></mc-icon>{{ portal.unread() }}
        </a>
      </header>
      <main class="pt-main"><router-outlet /></main>
      @if (portal.locked()) {
        <div class="pt-lock" role="dialog" aria-modal="true" aria-label="Session verrouillée">
          <form class="pt-lock__card" (submit)="$event.preventDefault(); unlock()">
            <mc-icon name="lock" aria-hidden="true"></mc-icon>
            <h2>Session verrouillée</h2>
            <p>Par sécurité, saisissez votre mot de passe pour continuer.</p>
            <input class="pt-input" type="password" autocomplete="current-password" aria-label="Mot de passe" [value]="lockPassword()" (input)="lockPassword.set($any($event.target).value)" />
            @if (lockError()) { <p class="pt-error" role="alert">{{ lockError() }}</p> }
            <button class="pt-btn pt-btn--primary" type="submit" [disabled]="!lockPassword()">Rouvrir</button>
            <button class="pt-btn pt-btn--secondary" type="button" (click)="portal.logout()">Me déconnecter</button>
          </form>
        </div>
      }
      <nav class="pt-tabs" aria-label="Navigation du portail">
        @for (t of tabs(); track t.path) {
          <a class="pt-tab" [routerLink]="t.path" routerLinkActive="pt-tab--on" [routerLinkActiveOptions]="{ exact: t.exact }">
            <mc-icon [name]="t.icon" aria-hidden="true"></mc-icon><span>{{ t.label }}</span>
          </a>
        }
      </nav>
    </div>
  `,
})
export class PortailShellComponent {
  protected readonly portal = inject(PortalService);
  private readonly router = inject(Router);

  /** Un accompagnant ne voit que les onglets que ses droits ouvrent ; le serveur refuse le reste de toute façon. */
  protected readonly tabs = computed(() => {
    const u = this.portal.user();

    return TABS.filter((t) => !u?.companion || (t.need !== 'owner' && u.rights[t.need]));
  });
  protected readonly title = signal('Polyclinique Hèrè');
  protected readonly back = signal<string | null>(null);
  protected readonly lockPassword = signal('');
  protected readonly lockError = signal('');

  constructor() {
    this.read();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.read());
    this.watchIdle();
  }

  /** Déconnexion après l'inactivité réglée côté serveur (le serveur expire aussi la session) : un téléphone partagé ne reste pas ouvert. */
  private watchIdle(): void {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = (): void => {
      clearTimeout(timer);
      // Appareil enregistré : verrouillage (mot de passe seul) ; sinon déconnexion.
      // Durée fixée par le serveur (`idle_minutes` de la session) : sans elle, le serveur reste seul juge.
      const minutes = this.portal.user()?.idle_minutes;
      if (!minutes) return;
      timer = setTimeout(() => (this.portal.user()?.trusted_device ? this.portal.lock() : void this.portal.logout()), minutes * 60 * 1000);
    };
    for (const e of ACTIVITY_EVENTS) window.addEventListener(e, arm, { passive: true });
    arm();
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(timer);
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, arm);
    });
  }

  protected async unlock(): Promise<void> {
    try {
      this.lockError.set('');
      await this.portal.unlock(this.lockPassword());
      this.lockPassword.set('');
    } catch {
      this.lockError.set('Mot de passe incorrect.');
    }
  }

  /** Titre et lien de retour de l'écran courant, lus dans les données de sa route. */
  private read(): void {
    let r = this.router.routerState.snapshot.root;
    while (r.firstChild) r = r.firstChild;
    this.title.set((r.data['title'] as string | undefined) ?? 'Polyclinique Hèrè');
    this.back.set((r.data['back'] as string | undefined) ?? null);
  }
}
