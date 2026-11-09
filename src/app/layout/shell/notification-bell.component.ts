import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { IconComponent } from '../../shared/ui/icon/icon.component';

export interface StaffNotificationItem {
  id: number;
  kind: string;
  title: string;
  body: string | null;
  link: string | null;
  read: boolean;
  when: string;
}

interface NotificationList {
  unread: number;
  items: StaffNotificationItem[];
}

/** Cloche du personnel : notifications de l'application (jamais de donnée médicale). Rafraîchie toutes les minutes. */
@Component({
  imports: [IconComponent],
  selector: 'app-notification-bell',
  template: `
    <div class="bell">
      <button type="button" class="bell__btn" [attr.aria-expanded]="open()" aria-label="Notifications" (click)="toggle()">
        <mc-icon name="notifications" aria-hidden="true"></mc-icon>
        @if (unread() > 0) { <span class="bell__count" aria-live="polite">{{ unread() }}</span> }
      </button>
      @if (open()) {
        <section class="bell__panel" aria-label="Notifications">
          <header class="bell__head"><strong>Notifications</strong>@if (unread() > 0) { <button type="button" class="bell__all" (click)="readAll()">Tout marquer comme lu</button> }</header>
          @for (n of items(); track n.id) {
            <button type="button" class="bell__item" [class.bell__item--new]="!n.read" (click)="openItem(n)">
              <strong>{{ n.title }}</strong>
              @if (n.body) { <span>{{ n.body }}</span> }
              <small>{{ n.when }}</small>
            </button>
          } @empty { <p class="bell__empty">Aucune notification.</p> }
        </section>
      }
    </div>
  `,
  styles: `
    .bell { position: relative; }
    .bell { position: relative; }
    .bell__btn { position: relative; width: 40px; height: 40px; border: 0; border-radius: var(--radius-md); background: transparent; cursor: pointer; color: var(--color-text-secondary); font-size: var(--text-lg); display: inline-flex; align-items: center; justify-content: center; }
    .bell__btn:hover { background: var(--color-sunken); color: var(--color-text-primary); }
    .bell__btn:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .bell__count { position: absolute; top: 2px; right: 2px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: var(--radius-full); background: var(--color-danger); color: var(--color-on-danger); font-family: var(--font-mono); font-size: var(--text-xs); font-weight: var(--font-weight-bold); line-height: 1; display: inline-flex; align-items: center; justify-content: center; }
    .bell__panel { position: absolute; right: 0; top: calc(100% + var(--space-2)); width: 360px; max-width: 92vw; max-height: 70vh; overflow: auto; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); box-shadow: var(--shadow-lg); z-index: var(--z-topbar-menu); }
    .bell__head { display: flex; justify-content: space-between; align-items: center; padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--color-border); font-size: var(--text-sm); }
    .bell__all { border: 0; background: none; color: var(--color-accent-text); font: inherit; font-size: var(--text-xs); font-weight: var(--font-weight-semibold); cursor: pointer; }
    .bell__all:hover { text-decoration: underline; }
    .bell__item { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: var(--space-3) var(--space-4); border: 0; border-bottom: 1px solid var(--color-border); background: var(--color-surface); font: inherit; font-size: var(--text-sm); text-align: left; color: var(--color-text-primary); cursor: pointer; }
    .bell__item:hover { background: var(--color-surface-2); }
    .bell__item--new { background: var(--color-accent-tint); }
    .bell__item small { color: var(--color-text-tertiary); font-size: var(--text-xs); }
    .bell__empty { margin: 0; padding: var(--space-4); color: var(--color-text-tertiary); font-size: var(--text-sm); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationBellComponent {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = `${environment.apiUrl}/me/notifications`;

  protected readonly unread = signal(0);
  protected readonly items = signal<StaffNotificationItem[]>([]);
  protected readonly open = signal(false);

  constructor() {
    this.refresh();
    const timer = setInterval(() => this.refresh(), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  private refresh(): void {
    this.http.get<NotificationList>(this.api).subscribe({
      next: (r) => {
        this.unread.set(r.unread);
        this.items.set(r.items);
      },
      error: () => undefined,   // hors ligne ou session expirée : la cloche reste telle quelle
    });
  }

  protected toggle(): void {
    this.open.update((v) => !v);
    if (this.open()) this.refresh();
  }

  protected openItem(n: StaffNotificationItem): void {
    this.open.set(false);
    if (!n.read) this.http.post(`${this.api}/${n.id}/read`, {}).subscribe({ next: () => this.refresh(), error: () => undefined });
    if (n.link) void this.router.navigateByUrl(n.link);
  }

  protected readAll(): void {
    this.http.post(`${this.api}/read-all`, {}).subscribe({ next: () => this.refresh(), error: () => undefined });
  }
}
