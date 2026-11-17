import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate } from '../../../core/utils/date.util';
import { TabsScrollDirective } from '../../../shared/ui/tabs-scroll/tabs-scroll.directive';
import { statusClass } from '../../secretariat/data/appointment.util';
import { DeskCompanion, Patient, PatientAppointment } from '../data/patient.model';
import { PatientsService } from '../data/patients.service';
import { sexLabel } from '../data/sexe.util';
import { fcfa } from '../../caisse/data/cash.util';
import { BookingPanelService } from '../../secretariat/data/booking-panel.service';
import { PatientSummaryService } from '../../../shared/patient-drawer/patient-summary.service';
import { SummaryBalance } from '../../../shared/patient-drawer/patient-summary.model';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientViewsComponent } from '../../../shared/patient-views/patient-views.component';

type Tab = 'coord' | 'cover' | 'rdv' | 'fact';

/** Fiche administrative : coordonnées, couverture, rendez-vous, factures. Aucun contenu médical. */
@Component({
  selector: 'app-patient-fiche',
  imports: [IconComponent, TabsScrollDirective, RouterLink, PatientViewsComponent],
  templateUrl: './patient-fiche.component.html',
  styleUrl: './patient-fiche.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientFicheComponent {
  private readonly patients = inject(PatientsService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  private readonly booking = inject(BookingPanelService);
  private readonly summaries = inject(PatientSummaryService);

  /** Identifiant du dossier (paramètre de route `:code`). */
  readonly code = input.required<string>();

  protected readonly formatDate = formatDate;
  protected readonly sexLabel = sexLabel;
  protected readonly Permission = Permission;
  protected readonly patient = signal<Patient | null>(null);
  protected readonly error = signal<'notfound' | 'failed' | null>(null);
  protected readonly tab = signal<Tab>('coord');
  protected readonly printing = signal<'fiche' | 'admission' | null>(null);

  protected readonly statusClass = statusClass;
  protected readonly appointments = signal<PatientAppointment[] | null>(null);
  protected readonly appointmentsFailed = signal(false);
  /** Reste dû du patient (lu dans la fiche rapide, mêmes droits : `caisse.voir`) ; null tant qu'il n'est pas arrivé ou sans ce droit. */
  protected readonly balance = signal<SummaryBalance | null>(null);
  protected readonly fcfa = fcfa;
  protected readonly canBook = computed(() => this.auth.hasPermission(Permission.AgendaCreer));
  protected readonly canSeeBills = computed(() => this.auth.hasPermission(Permission.CaisseVoir));

  // L'onglet « Rendez-vous » croise deux domaines : il n'est proposé qu'avec le droit de lire l'agenda.
  protected readonly tabs = computed<{ key: Tab; label: string }[]>(() => [
    { key: 'coord', label: 'Coordonnées' },
    { key: 'cover', label: 'Couverture' },
    ...(this.auth.hasPermission(Permission.AgendaVoir) ? [{ key: 'rdv' as Tab, label: 'Rendez-vous' }] : []),
    { key: 'fact', label: 'Factures' },
  ]);

  // Le dossier médical n'est jamais lu ici : le panneau n'est qu'un rappel pour ceux qui n'y ont pas droit.
  protected readonly medicalLocked = computed(() => !this.auth.hasPermission(Permission.DossierMedicalVoir));
  protected readonly initials = computed(() => {
    const p = this.patient();
    return p ? `${p.nom.charAt(0)}${p.prenoms.charAt(0)}` : '';
  });
  protected readonly coordRows = computed(() => {
    const p = this.patient();
    if (!p) return [];
    return [
      ['Nom et prénoms', p.nom_complet],
      ['Sexe', sexLabel(p.sexe)],
      ['Date de naissance', p.date_naissance ? formatDate(p.date_naissance) : p.age_estime ? `${p.age} ans (âge estimé)` : '—'],
      ['Téléphone', p.telephone],
      ['Quartier', p.quartier ?? '—'],
      ['Repère', p.repere ?? '—'],
      ["Contact d'urgence", p.urgence_nom ? `${p.urgence_nom}${p.urgence_tel ? ' · ' + p.urgence_tel : ''}` : '—'],
      ['Dernière visite', formatDate(p.derniere_visite)],
    ];
  });

  constructor() {
    effect(() => {
      const code = this.code();
      this.patient.set(null);
      this.error.set(null);
      this.tab.set('coord');
      this.appointments.set(null);
      this.appointmentsFailed.set(false);
      this.balance.set(null);
      this.patients.get(code).subscribe({
        next: (p) => {
          this.patient.set(p);
          this.loadCompanions(p.code);
          this.loadAppointments(p.code); // `p.code` : le dossier conservé si l'ancien identifiant a été fusionné
          this.loadBalance(p.code);
        },
        error: (e) => this.error.set(e.status === 404 ? 'notfound' : 'failed'),
      });
    });
  }

  private loadCompanions(code: string): void {
    this.companionCodes.set({});
    this.patients.companions(code).subscribe({ next: (rows) => this.companions.set(rows), error: () => this.companions.set([]) });
  }

  /** Confirme l'accompagnant au guichet (pièce d'identité contrôlée) et affiche son code d'accès une seule fois. */
  protected confirmCompanion(c: DeskCompanion): void {
    this.patients.confirmCompanion(this.code(), c.id).subscribe({
      next: (r) => {
        this.companionCodes.update((m) => ({ ...m, [c.id]: r.access_code }));
        this.companions.update((rows) => rows.map((x) => (x.id === c.id ? { ...x, status: 'Actif' } : x)));
      },
      error: (e) => this.toast.error(e.error?.message ?? "L'accompagnant n'a pas pu être confirmé."),
    });
  }

  /** Reste dû : réutilise la lecture de la fiche rapide (une seule définition, `InvoiceCalculator` côté serveur) ; jamais recalculé ici. */
  private loadBalance(code: string): void {
    if (!this.canSeeBills()) return;
    this.summaries.get(code).subscribe({ next: (s) => this.balance.set(s.solde ?? null), error: () => this.balance.set(null) });
  }

  /** Ouvre le panneau de réservation avec ce patient déjà choisi (même geste que depuis la fiche rapide). */
  protected book(): void {
    const p = this.patient();
    if (!p) return;
    this.booking.openNew({ patient: { code: p.code, nom_complet: p.nom_complet, age: p.age, telephone: p.telephone, compte_portail: p.compte_portail } });
  }

  private loadAppointments(code: string): void {
    if (!this.auth.hasPermission(Permission.AgendaVoir)) return;
    this.patients.appointments(code).subscribe({
      next: (rows) => this.appointments.set(rows),
      error: () => this.appointmentsFailed.set(true),
    });
  }

  protected readonly verifying = signal(false);
  protected readonly issuedCode = signal<{ code: string; valid_hours: number } | null>(null);
  protected readonly resetCode = signal<{ code: string; valid_hours: number } | null>(null);
  protected readonly companions = signal<DeskCompanion[]>([]);
  /** Code d'accès d'un accompagnant, montré une seule fois à l'agent qui le remet (par identifiant d'accompagnant). */
  protected readonly companionCodes = signal<Record<number, string | undefined>>({});

  /** Remet un code d'activation du portail (identité déjà vérifiée) : affiché une seule fois à l'agent. */
  protected issueCode(): void {
    this.patients.portalActivationCode(this.code()).subscribe({
      next: (r) => this.issuedCode.set(r),
      error: (e) => this.toast.error(e.error?.message ?? "Le code n'a pas pu être créé."),
    });
  }

  /** Mot de passe oublié : code à usage unique remis en main propre, après contrôle de la pièce d'identité. */
  protected issueResetCode(): void {
    this.patients.portalResetCode(this.code()).subscribe({
      next: (r) => this.resetCode.set(r),
      error: (e) => this.toast.error(e.error?.message ?? "Le code n'a pas pu être créé."),
    });
  }

  protected verify(): void {
    this.verifying.set(true);
    this.patients.verifyIdentity(this.code()).subscribe({
      next: (p) => {
        this.verifying.set(false);
        this.patient.set(p);
        this.toast.success('Identité vérifiée. Le lien de parenté éventuel est confirmé.');
      },
      error: (e) => {
        this.verifying.set(false);
        this.toast.error(e.error?.message ?? "La vérification n'a pas abouti.");
      },
    });
  }

  protected print(kind: 'fiche' | 'admission'): void {
    const p = this.patient();
    if (!p || this.printing()) return;
    this.printing.set(kind);
    this.patients.pdf(p.code, kind).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        this.printing.set(null);
      },
      error: () => {
        this.printing.set(null);
        this.toast.error("Le document n'a pas pu être généré.");
      },
    });
  }

  protected selectTab(tab: Tab): void {
    this.tab.set(tab);
  }
}
