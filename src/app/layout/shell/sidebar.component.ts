import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { BADGE_TONE, BadgeTone, GROUP_LABEL, NavItem } from '../../core/navigation/nav.config';
import { NavSection, activeItem, badgeText } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { NavModel } from './nav-model.service';
import { SidebarState } from './sidebar-state.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * Barre latérale : bloc « Principal » (les écrans du métier de la personne), sections par domaine repliables, section finale
 * « Autres écrans » (visibles mais sans droit d'agir, repliée), pied fixe (Replier). Visibilité par permission, jamais par nom de rôle ;
 * le calcul vit dans `NavModel`.
 */
@Component({
  selector: 'app-sidebar',
  imports: [IconComponent, RouterLink, NgTemplateOutlet],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.sidebar--float]': 'state.floating()',
    '[class.sidebar--open]': 'state.overlay()',
    '[attr.inert]': "hidden() ? '' : null",
    '(keydown)': 'onKey($event)',
  },
})
export class SidebarComponent {
  protected readonly auth = inject(AuthService);
  protected readonly state = inject(SidebarState);
  private readonly model = inject(NavModel);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  protected readonly top = this.model.top;
  protected readonly principal = this.model.principal;
  protected readonly sections = this.model.sections;
  private readonly active = computed(() => activeItem(this.url(), this.model.visible()));
  /** Un onglet (`tabOf`) allume l'entrée de menu qui le porte. */
  protected readonly activePath = computed(() => this.active()?.tabOf ?? this.active()?.path ?? null);
  /** Section de la page courante : ouverte d'office (y compris « Autres écrans » quand l'écran actif en fait partie). */
  private readonly activeGroup = computed(() => {
    const path = this.activePath();
    if (!path) return null;
    const section = this.sections().find((s) => s.items.some((i) => i.path === path));
    return section?.group.id ?? this.active()?.group ?? null;
  });

  protected readonly compact = this.state.compact;
  protected readonly hidden = computed(() => this.state.mode() === 'drawer' && !this.state.drawerOpen());

  constructor() {
    // Tiroir ouvert : le focus entre dans la barre (bouton de fermeture en premier).
    effect(() => {
      if (this.state.overlay()) setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>(FOCUSABLE)?.focus());
    });
  }

  protected isOpen(section: NavSection): boolean {
    return this.compact() || (this.state.groups()[section.group.id] ?? section.group.id === this.activeGroup());
  }

  protected toggle(section: NavSection): void {
    this.state.toggleGroup(section.group.id, this.isOpen(section));
  }

  protected tip(item: NavItem): string {
    return `${GROUP_LABEL[item.group]} · ${item.label}`;
  }

  /** Infobulle ou rappel du domaine pour une entrée rangée dans « Autres écrans ». */
  protected domain(section: NavSection, item: NavItem): string | null {
    return section.group.id === 'autres' ? GROUP_LABEL[item.group] : null;
  }

  protected groupBadge(section: NavSection): number {
    return section.items.reduce((sum, item) => sum + this.badge(item), 0);
  }

  protected text(count: number): string {
    return badgeText(count);
  }

  protected tone(item: NavItem): BadgeTone {
    return item.badge ? BADGE_TONE[item.badge] : 'info';
  }

  protected badge(item: NavItem): number {
    return this.model.badge(item);
  }

  /** Échap ferme le tiroir ; Tab reste dans la barre tant qu'elle est ouverte par-dessus la page. */
  protected onKey(event: KeyboardEvent): void {
    if (!this.state.overlay()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.state.closeDrawer();
      return;
    }
    if (event.key !== 'Tab') return;
    const all = Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (all.length === 0) return;
    const first = all[0];
    const last = all[all.length - 1];
    const current = document.activeElement;
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }
}
