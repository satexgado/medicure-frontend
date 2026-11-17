import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ThemeService } from '../../core/theme/theme.service';
import { DensityService } from '../../core/density/density.service';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { ChoicesService } from '../../core/services/choices.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleSignalsService, SIGNALS_REFRESH_MS, SIGNAL_ENTRY_RIGHTS } from '../../core/signals/role-signals.service';
import { ConnectivityService } from '../../core/services/connectivity.service';
import { CashService } from '../../features/caisse/data/cash.service';
import { HomeCareService } from '../../features/domicile/data/home.service';
import { PharmacyService } from '../../features/pharmacie/data/pharmacy.service';
import { LabService } from '../../features/laboratoire/data/lab.service';
import { NursingStore } from '../../features/infirmier/data/nursing.store';
import { PatientsService } from '../../features/patients/data/patients.service';
import { MedicalService } from '../../features/medecin/data/medical.service';
import { AgendaService } from '../../features/secretariat/data/agenda.service';
import { LockScreenComponent } from './lock-screen.component';
import { NextUpComponent } from './next-up.component';
import { NotificationBellComponent } from './notification-bell.component';
import { QuickJumpComponent } from './quick-jump.component';
import { PATIENT_SEARCH_ENTRY } from './search/universal-search.service';
import { SidebarComponent } from './sidebar.component';
import { WayfindingBarComponent } from './wayfinding-bar.component';
import { WayfindingService } from './wayfinding.service';
import { SidebarState } from './sidebar-state.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { DensitySwitchComponent } from '../../shared/ui/density-switch/density-switch.component';
import { BookingPanelComponent } from '../../features/secretariat/booking-panel/booking-panel.component';
import { BookingPanelService } from '../../features/secretariat/data/booking-panel.service';
import { PatientDrawerComponent } from '../../shared/patient-drawer/patient-drawer.component';
import { PatientDrawerService } from '../../shared/patient-drawer/patient-drawer.service';
import { PatientSummaryService } from '../../shared/patient-drawer/patient-summary.service';
import { RecentPatientsService } from '../../shared/patient-drawer/recent-patients.service';

/**
 * Coque de l'application : barre latérale fixe (256 px, repliable à 92 px ; icônes seules de 720 à 1099 px,
 * tiroir sous 720 px), en-tête de 68 px, zone principale.
 */
@Component({
  selector: 'app-shell',
  imports: [IconComponent, DensitySwitchComponent, RouterOutlet, RouterLink, NotificationBellComponent, NextUpComponent, LockScreenComponent, SidebarComponent, QuickJumpComponent, PatientDrawerComponent, BookingPanelComponent, WayfindingBarComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShellComponent {
  protected readonly auth = inject(AuthService);
  private readonly patients = inject(PatientsService);
  private readonly agenda = inject(AgendaService);
  private readonly medical = inject(MedicalService);
  private readonly nursing = inject(NursingStore);
  private readonly lab = inject(LabService);
  private readonly cash = inject(CashService);
  private readonly home = inject(HomeCareService);
  private readonly pharmacy = inject(PharmacyService);
  private readonly roleSignals = inject(RoleSignalsService);
  protected readonly conn = inject(ConnectivityService);
  private readonly choices = inject(ChoicesService);
  protected readonly sidebar = inject(SidebarState);
  protected readonly theme = inject(ThemeService);
  /** Instancié ici : le confort d'affichage du compte s'applique dès que la coque s'ouvre (le portail et le soignant lisent la copie de l'appareil, posée par index.html). */
  private readonly density = inject(DensityService);
  protected readonly patientDrawer = inject(PatientDrawerService);
  protected readonly booking = inject(BookingPanelService);
  private readonly summaries = inject(PatientSummaryService);
  private readonly recents = inject(RecentPatientsService);
  /** Repérage (retour à l'endroit d'origine, fil d'Ariane, titre de l'onglet) : instancié avec la coque pour suivre le premier écran. */
  private readonly wayfinding = inject(WayfindingService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly jumpOpen = signal(false);
  private readonly nextUp = viewChild(NextUpComponent);
  protected readonly userOpen = signal(false);

  /** La barre de l'en-tête cherche des patients pour qui peut lire au moins une fiche rapide ; sinon elle ne mène qu'aux écrans. */
  protected readonly canSearchPatients = computed(() => PATIENT_SEARCH_ENTRY.some((p) => this.auth.hasPermission(p)));
  protected readonly initials = computed(() =>
    (this.auth.user()?.name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join(''),
  );
  protected readonly roles = computed(() => this.auth.user()?.roles?.join(', ') ?? '');

  constructor() {
    // Un rendez-vous pris (ou déplacé, annulé) depuis n'importe quel écran : fiches rapides relues, pastilles de l'agenda à jour.
    effect(() => {
      this.booking.version();
      untracked(() => {
        this.summaries.clear();
        if (this.auth.hasPermission(Permission.AgendaVoir)) this.agenda.refreshCounts();
      });
    });
    // Verrouillage d'inactivité ou déconnexion : plus aucune fiche patient ni donnée de santé laissée à l'écran ou en mémoire
    // (ni la recherche ouverte, ni la liste des patients récents).
    effect(() => {
      if (this.auth.locked()) untracked(() => { this.patientDrawer.reset(); this.summaries.clear(); this.recents.clear(); this.wayfinding.clear(); this.jumpOpen.set(false); });
    });
    inject(DestroyRef).onDestroy(() => { this.patientDrawer.reset(); this.summaries.clear(); this.recents.clear(); this.wayfinding.leave(); });
    effect(() => {
      // Listes de choix du serveur (motifs, types…) : une fois la session ouverte.
      if (this.auth.user()) this.choices.load();
      if (this.auth.hasPermission(Permission.PatientMerge)) this.patients.refreshPendingDuplicates();
      if (this.auth.hasPermission(Permission.AgendaVoir)) this.agenda.refreshCounts();
      // Alertes du médecin : seulement s'il a un profil médecin (sinon l'API répond 403, ignoré).
      if (this.auth.hasPermission(Permission.DossierMedicalVoir) && this.auth.user()?.is_practitioner) this.medical.refreshCounts();
      if (this.auth.hasPermission(Permission.PrescriptionsSoinsModifier)) void this.nursing.loadTasks();
      if (this.auth.hasPermission(Permission.LaboratoireVoir)) this.lab.refreshCounts();
      if (this.auth.hasPermission(Permission.CaisseVoir)) this.cash.refreshCounts();
      if (this.auth.hasPermission(Permission.VisitesDomicileVoir)) this.home.refreshCounts();
      if (this.auth.hasPermission(Permission.PharmacieVoir)) this.pharmacy.refreshCounts();
      // Pastilles des métiers sans file (imagerie, urgences, maternité, hospitalisation, direction, comptabilité, RH, qualité).
      if (this.auth.hasAnyPermission(SIGNAL_ENTRY_RIGHTS)) this.roleSignals.refresh();
    });
    effect(() => {
      if (this.auth.locked() || !this.auth.user()) untracked(() => this.roleSignals.clear());
    });
    const signalsTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !this.auth.locked() && this.auth.hasAnyPermission(SIGNAL_ENTRY_RIGHTS)) this.roleSignals.refresh();
    }, SIGNALS_REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(signalsTimer));
  }

  /** Pastille de réseau : en ligne, hors ligne, saisies en attente, synchronisation en cours. */
  protected readonly net = computed(() => {
    const pending = this.nursing.pendingCount();
    if (!this.conn.online()) return { cls: 'net-pill--offline', icon: 'cloud_off', label: 'Hors ligne' };
    if (this.nursing.syncing()) return { cls: 'net-pill--sync', icon: 'sync', label: 'Synchronisation…' };
    if (pending) return { cls: 'net-pill--pending', icon: 'cloud_upload', label: `${pending} en attente` };
    return { cls: '', icon: 'cloud_done', label: 'En ligne' };
  });
  protected readonly pending = this.nursing.pendingCount;
  protected readonly syncing = this.nursing.syncing;
  protected readonly synced = this.nursing.lastSynced;

  /** Lien d'évitement : le focus saute la barre latérale et va au contenu (sans toucher à l'adresse). */
  protected skipToContent(event: Event): void {
    event.preventDefault();
    document.getElementById('contenu')?.focus();
  }

  protected logout(): void {
    this.userOpen.set(false);
    void this.auth.logout();
  }

  /** Un clic hors du menu du compte, ou Échap, le referme. */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (this.userOpen() && !(event.target as HTMLElement).closest('.shell__user')) this.userOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.userOpen()) {
      this.userOpen.set(false);
      this.host.nativeElement.querySelector<HTMLElement>('.shell__avatar')?.focus();
    }
  }

  /** Ctrl/Cmd + K ouvre le saut rapide, où que l'on soit dans l'application. */
  @HostListener('document:keydown', ['$event'])
  protected onGlobalKey(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !this.auth.locked()) {
      event.preventDefault();
      this.jumpOpen.set(true);
    }
    // « / » ouvre la recherche (comme sur la plupart des outils), sauf quand on est en train d'écrire quelque part.
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !this.auth.locked() && !this.jumpOpen() && !isTyping(event.target)) {
      event.preventDefault();
      this.jumpOpen.set(true);
    }
    // Alt + S : le prochain patient à mon poste (« Suivant »), où que l'on soit.
    if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'KeyS' && !this.auth.locked()) {
      event.preventDefault();
      this.nextUp()?.open();
    }
  }
}

/** La cible d'une touche est-elle un champ de saisie ? (la touche « / » y reste un caractère). */
function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  return el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName);
}
