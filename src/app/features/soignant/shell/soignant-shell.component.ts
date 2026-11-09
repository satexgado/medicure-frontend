import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ConnectivityService } from '../../../core/services/connectivity.service';
import { FieldStore } from '../data/field.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Coque de l'application du soignant à domicile : en-tête vert, état du réseau, contenu, barre d'onglets du bas. Pensée pour le téléphone, une main, plein soleil. */
@Component({
  selector: 'app-soignant-shell',
  imports: [IconComponent, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './soignant-shell.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SoignantShellComponent {
  protected readonly store = inject(FieldStore);
  protected readonly conn = inject(ConnectivityService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly title = signal('Ma tournée');
  protected readonly pending = computed(() => this.store.pending().length);
  protected readonly who = computed(() => {
    const s = this.store.tour()?.staff;
    return s ? `${s.name} · ${s.role}` : (this.auth.user()?.name ?? '');
  });
  protected readonly net = computed(() => {
    if (!this.conn.online()) return { cls: 'sg-net--off', icon: 'cloud_off', label: 'Hors ligne' };
    if (this.store.syncing()) return { cls: 'sg-net--sync', icon: 'sync', label: 'Envoi…' };
    return { cls: '', icon: 'cloud_done', label: 'En ligne' };
  });
  protected readonly tabs = [
    { path: '/soignant/tournee', label: 'Tournée', icon: 'route' },
    { path: '/soignant/fiche', label: 'Fiche', icon: 'description' },
    { path: '/soignant/encaisser', label: 'Encaisser', icon: 'payments' },
    { path: '/soignant/envoi', label: 'Envoi', icon: 'cloud_sync' },
  ];

  constructor() {
    void this.store.load();
    this.read();
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.read());
  }

  protected toggleNet(): void {
    this.conn.toggleSimulation();
  }

  protected logout(): void {
    void this.auth.logout();
  }

  private read(): void {
    let r = this.router.routerState.snapshot.root;
    while (r.firstChild) r = r.firstChild;
    this.title.set((r.data['title'] as string | undefined) ?? 'Ma tournée');
  }
}
