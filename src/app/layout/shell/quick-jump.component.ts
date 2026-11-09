import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { GROUP_LABEL, MAX_PINS, NAV_ITEMS, NavItem, isPinnable } from '../../core/navigation/nav.config';
import { fold } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { SidebarState } from './sidebar-state.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** Saut rapide (Ctrl/Cmd + K) : atteindre un écran par son nom parmi ceux que la personne a le droit de voir. */
@Component({
  imports: [IconComponent],
  selector: 'app-quick-jump',
  templateUrl: './quick-jump.component.html',
  styleUrl: './quick-jump.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickJumpComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly opener = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('field');

  readonly closed = output<void>();
  protected readonly query = signal('');
  protected readonly index = signal(0);
  protected readonly notice = signal('');
  private readonly state = inject(SidebarState);

  protected readonly results = computed<NavItem[]>(() => {
    const visible = NAV_ITEMS.filter((item) => this.auth.hasAnyPermission(item.permissions));
    const words = fold(this.query()).split(/\s+/).filter(Boolean);
    if (words.length === 0) return visible;
    return visible.filter((item) => {
      const haystack = fold(`${item.label} ${GROUP_LABEL[item.group]}`);
      return words.every((w) => haystack.includes(w));
    });
  });

  constructor() {
    afterNextRender(() => this.input().nativeElement.focus());
  }

  protected groupOf(item: NavItem): string {
    return GROUP_LABEL[item.group];
  }

  protected type(value: string): void {
    this.query.set(value);
    this.index.set(0);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.results().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (count) this.index.update((i) => (i + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) this.index.update((i) => (i - 1 + count) % count);
        break;
      case 'Enter': {
        event.preventDefault();
        const item = this.results()[this.index()];
        if (!item) break;
        // Ctrl/Cmd + Entrée épingle ou retire l'écran choisi ; Entrée seul l'ouvre.
        if (event.ctrlKey || event.metaKey) this.pin(item);
        else this.go(item);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
      case 'Tab':
        event.preventDefault(); // la fenêtre ne contient qu'un champ : le focus y reste
        break;
    }
  }

  protected canPin(item: NavItem): boolean {
    return isPinnable(item);
  }

  protected pinned(item: NavItem): boolean {
    return this.state.isPinned(item.path);
  }

  protected pin(item: NavItem): void {
    if (!isPinnable(item)) return;
    const wasPinned = this.pinned(item);
    this.notice.set(
      !this.state.togglePin(item.path)
        ? `${MAX_PINS} écrans épinglés au maximum : retirez-en un d'abord.`
        : wasPinned ? `« ${item.label} » retiré de « Principal ».` : `« ${item.label} » épinglé en tête de « Principal ».`,
    );
  }

  protected go(item: NavItem): void {
    void this.router.navigateByUrl(item.path);
    this.closed.emit();
  }

  protected close(): void {
    this.closed.emit();
    this.opener?.focus?.();
  }
}
