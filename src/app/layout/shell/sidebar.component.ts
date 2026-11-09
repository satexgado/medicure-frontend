import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { BADGE_TONE, BadgeTone, GROUP_LABEL, NAV_GROUPS, NAV_ITEMS, NavItem } from '../../core/navigation/nav.config';
import { NavSection, activeItem, badgeText, buildSections, principalItems } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { CashService } from '../../features/caisse/data/cash.service';
import { HomeCareService } from '../../features/domicile/data/home.service';
import { LabService } from '../../features/laboratoire/data/lab.service';
import { MedicalService } from '../../features/medecin/data/medical.service';
import { NursingStore } from '../../features/infirmier/data/nursing.store';
import { PatientsService } from '../../features/patients/data/patients.service';
import { PharmacyService } from '../../features/pharmacie/data/pharmacy.service';
import { AgendaService } from '../../features/secretariat/data/agenda.service';
import { SidebarState } from './sidebar-state.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';

const FOCUSABLE = 'a[href], button:not([disabled])';

/**
 * Barre latérale : bloc « Principal » (les écrans du métier de la personne), sections par domaine repliables,
 * pied fixe (compte, aide, replier, quitter). Visibilité par permission, jamais par nom de rôle.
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
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly patients = inject(PatientsService);
  private readonly agenda = inject(AgendaService);
  private readonly medical = inject(MedicalService);
  private readonly nursing = inject(NursingStore);
  private readonly lab = inject(LabService);
  private readonly cash = inject(CashService);
  private readonly home = inject(HomeCareService);
  private readonly pharmacy = inject(PharmacyService);

  private readonly url = toSignal(
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => this.router.url)),
    { initialValue: this.router.url },
  );

  private readonly visible = computed(() => NAV_ITEMS.filter((item) => this.auth.hasAnyPermission(item.permissions)));
  protected readonly top = computed(() => this.visible().filter((i) => i.group === 'top'));
  protected readonly footer = computed(() => this.visible().filter((i) => i.group === 'footer'));
  protected readonly principal = computed(() => principalItems(this.visible(), this.state.pins()));
  protected readonly sections = computed(() => buildSections(NAV_GROUPS, this.visible(), this.principal()));
  private readonly active = computed(() => activeItem(this.url(), this.visible()));
  protected readonly activePath = computed(() => this.active()?.path ?? null);
  private readonly activeGroup = computed(() => this.active()?.group ?? null);

  protected readonly compact = this.state.compact;
  protected readonly hidden = computed(() => this.state.mode() === 'drawer' && !this.state.drawerOpen());
  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''),
  );
  protected readonly roles = computed(() => this.auth.user()?.roles?.join(', ') ?? '');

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
    switch (item.badge) {
      case 'duplicates': return this.patients.pendingDuplicates();
      case 'waiting': return this.agenda.waitingCount();
      case 'toConfirm': return this.agenda.toConfirmCount();
      case 'callbacks': return this.agenda.callbackCount();
      case 'critical': return this.medical.pendingCritical();
      case 'lateCare': return this.medical.lateCare();
      case 'nurseLate': return this.nursing.lateCount();
      case 'labCollections': return this.lab.counts().collections;
      case 'labEntry': return this.lab.counts().entry;
      case 'labValidation': return this.lab.counts().validation;
      case 'cashToCollect': return this.cash.counts().to_collect;
      case 'cashUnpaid': return this.cash.counts().unpaid;
      case 'homeNew': return this.home.counts().new;
      case 'homeValidate': return this.home.counts().to_validate;
      case 'phPrescriptions': return this.pharmacy.counts().prescriptions;
      default: return 0;
    }
  }

  protected logout(): void {
    void this.auth.logout();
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
