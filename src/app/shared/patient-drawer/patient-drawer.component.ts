import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, ElementRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { formatDate } from '../../core/utils/date.util';
import { fcfa } from '../../features/caisse/data/cash.util';
import { FLOW_ENTRY } from '../../features/parcours/flow.store';
import { BookingPanelService } from '../../features/secretariat/data/booking-panel.service';
import { IconComponent } from '../ui/icon/icon.component';
import { PatientDrawerService } from './patient-drawer.service';
import { PatientSummary, SummaryVitals } from './patient-summary.model';
import { PatientSummaryService } from './patient-summary.service';
import { RecentPatientsService } from './recent-patients.service';

type DrawerState = 'loading' | 'ready' | 'error' | 'notfound' | 'denied' | 'offline';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface VitalLine {
  label: string;
  value: string;
  flag: boolean;
}

/**
 * Fiche patient rapide : tiroir lecture seule monté dans la coque, ouvert par un clic sur un nom de patient (`mcPatient`).
 * Il affiche ce que le serveur renvoie (chaque section selon les droits) et n'écrit jamais rien.
 */
@Component({
  selector: 'app-patient-drawer',
  imports: [IconComponent],
  templateUrl: './patient-drawer.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientDrawerComponent {
  private readonly drawer = inject(PatientDrawerService);
  private readonly summaries = inject(PatientSummaryService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly booking = inject(BookingPanelService);
  private readonly recents = inject(RecentPatientsService);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private sub: Subscription | null = null;

  protected readonly target = this.drawer.target;
  protected readonly state = signal<DrawerState>('loading');
  protected readonly data = signal<PatientSummary | null>(null);
  protected readonly fcfa = fcfa;
  protected readonly date = formatDate;

  protected readonly name = computed(() => this.data()?.identite.nom_complet ?? this.target()?.name ?? this.target()?.code ?? '');
  protected readonly sexLabel = computed(() => {
    const s = this.data()?.identite.sexe;
    return s === 'F' ? 'Femme' : s === 'M' ? 'Homme' : null;
  });
  /** « Prendre un rendez-vous » : droit de réservation ET fiche administrative lisible (le formulaire cherche le patient). */
  /** Écran de soins de l'infirmier : soins ou dossier médical en lecture suffisent à l'ouvrir. */
  protected readonly canCare = computed(() => this.auth.hasPermission(Permission.PrescriptionsSoinsVoir) || this.auth.hasPermission(Permission.DossierMedicalVoir));
  /** Le Parcours est ouvert à qui peut lire au moins une étape (le serveur filtre ensuite). */
  protected readonly canFlow = computed(() => FLOW_ENTRY.some((p) => this.auth.hasPermission(p)));
  protected readonly canBook = computed(() => this.auth.hasPermission(Permission.AgendaCreer) && !!this.data()?.administratif);
  protected readonly vitals = computed<VitalLine[]>(() => this.vitalLines(this.data()?.clinique?.constantes ?? null));
  protected readonly firstInvoice = computed(() => this.data()?.solde?.invoices[0]?.code ?? null);

  constructor() {
    effect(() => {
      const t = this.target();
      untracked(() => {
        this.sub?.unsubscribe();
        if (!t) {
          this.data.set(null);
          return;
        }
        if (this.data()?.identite.code !== t.code) this.data.set(null);
        this.load(t.code, false);
        // Le focus entre dans le tiroir dès son affichage.
        setTimeout(() => this.panel()?.nativeElement.focus(), 0);
      });
    });
  }

  protected close(): void {
    this.drawer.close();
  }

  protected retry(): void {
    const t = this.target();
    if (t) this.load(t.code, true);
  }

  protected book(): void {
    const s = this.data();
    if (!s?.administratif) return;
    this.drawer.close();
    this.booking.openNew({
      patient: {
        code: s.identite.code, nom_complet: s.identite.nom_complet, age: s.identite.age,
        telephone: s.administratif.telephone ?? '', compte_portail: s.administratif.compte_portail,
      },
    });
  }

  protected go(commands: string[], queryParams?: Record<string, string>): void {
    this.drawer.close();
    void this.router.navigate(commands, { queryParams });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.target()) this.close();
  }

  /** Tab reste dans le tiroir (le fond de la coque est inerte). */
  protected onKey(event: KeyboardEvent): void {
    if (event.key !== 'Tab') return;
    const root = this.panel()?.nativeElement;
    if (!root) return;
    const all = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (all.length === 0) return;
    const first = all[0];
    const last = all[all.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === root)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private load(code: string, force: boolean): void {
    this.state.set('loading');
    this.sub = this.summaries.get(code, force).subscribe({
      next: (s) => {
        this.data.set(s);
        this.state.set('ready');
        // Les patients ouverts attendent dans la recherche universelle (Ctrl K).
        this.recents.remember(s.identite.code, s.identite.nom_complet);
      },
      error: (e: HttpErrorResponse) => {
        this.state.set(e.status === 404 ? 'notfound' : e.status === 403 ? 'denied' : e.status === 0 ? 'offline' : 'error');
      },
    });
  }

  private vitalLines(v: SummaryVitals | null): VitalLine[] {
    if (!v) return [];
    const f = v.flags ?? {};
    const out: VitalLine[] = [];
    if (v.systolic !== null && v.diastolic !== null) out.push({ label: 'Tension', value: `${v.systolic}/${v.diastolic}`, flag: !!f['blood_pressure'] });
    if (v.pulse !== null) out.push({ label: 'Pouls', value: `${v.pulse}/min`, flag: !!f['pulse'] });
    if (v.temperature !== null) out.push({ label: 'Température', value: `${v.temperature} °C`, flag: !!f['temperature'] });
    if (v.respiratory_rate !== null) out.push({ label: 'Fréq. resp.', value: `${v.respiratory_rate}/min`, flag: !!f['respiratory_rate'] });
    if (v.spo2 !== null) out.push({ label: 'SpO₂', value: `${v.spo2} %`, flag: !!f['spo2'] });
    if (v.weight_kg !== null) out.push({ label: 'Poids', value: `${v.weight_kg} kg`, flag: false });
    return out;
  }
}
