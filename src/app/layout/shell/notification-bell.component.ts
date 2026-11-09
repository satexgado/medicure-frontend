import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';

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
  selector: 'app-notification-bell',
  template: `
    <div class="bell">
      <button type="button" class="bell__btn" [attr.aria-expanded]="open()" aria-label="Notifications" (click)="toggle()">
        <span class="material-symbols-outlined" aria-hidden="true">notifications</span>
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
    .bell__btn { position: relative; width: 44px; height: 44px; border: 0; border-radius: 8px; background: transparent; cursor: pointer; color: var(--color-text-primary); display: inline-flex; align-items: center; justify-content: center; }
    .bell__btn:hover { background: var(--color-surface-2); }
    .bell__btn:focus-visible { outline: 3px solid var(--focus-ring); outline-offset: 2px; }
    .bell__count { position: absolute; top: 4px; right: 4px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--color-danger); color: #fff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; }
    .bell__panel { position: absolute; right: 0; top: 50px; width: 360px; max-width: 92vw; max-height: 70vh; overflow: auto; background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 12px; box-shadow: 0 8px 24px rgba(10, 30, 25, 0.16); z-index: 20; }
    .bell__head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--color-divider); }
    .bell__all { border: 0; background: none; color: var(--color-accent-text); font: inherit; font-size: 14px; cursor: pointer; text-decoration: underline; }
    .bell__item { display: flex; flex-direction: column; gap: 2px; width: 100%; padding: 12px 16px; border: 0; border-bottom: 1px solid var(--color-divider); background: var(--color-surface); font: inherit; text-align: left; color: var(--color-text-primary); cursor: pointer; }
    .bell__item--new { background: var(--color-accent-tint); }
    .bell__item small { color: var(--color-text-secondary); }
    .bell__empty { margin: 0; padding: 18px 16px; color: var(--color-text-secondary); }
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
