import { HttpErrorResponse } from '@angular/common/http';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { PatientSummary } from '../../../shared/patient-drawer/patient-summary.model';
import { PatientSummaryService } from '../../../shared/patient-drawer/patient-summary.service';
import { RecentPatientsService } from '../../../shared/patient-drawer/recent-patients.service';
import { HistoryFamily, HistoryFamilyInfo, HistoryItem } from '../../../shared/patient-views/patient-history.model';
import { FAMILY_VIEW, HistoryLink, dayHeading, groupByDay, historyLink } from '../../../shared/patient-views/patient-history.links';
import { PatientHistoryService } from '../../../shared/patient-views/patient-history.service';
import { PatientViewsComponent } from '../../../shared/patient-views/patient-views.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { BookingPanelService } from '../../secretariat/data/booking-panel.service';

type Load = 'loading' | 'ready' | 'notfound' | 'denied' | 'offline' | 'error';

const PAGE = 25;

/**
 * « Historique » du patient : le fil de TOUT ce qui lui est arrivé dans la clinique, tous modules confondus (rendez-vous, consultations, analyses, imagerie,
 * ordonnances, factures, séjours, urgences, bloc, maternité, domicile), du plus récent au plus ancien, groupé par journée. Chaque ligne ouvre l'écran du
 * module concerné (seulement si la personne peut le lire). Ne montre jamais une valeur de résultat ni un compte rendu : ce sont des résumés, le détail reste
 * dans l'écran du module, derrière son droit. Les familles proposées sont celles que le serveur autorise.
 */
@Component({
  selector: 'app-patient-historique',
  imports: [NgTemplateOutlet, RouterLink, IconComponent, PatientViewsComponent],
  templateUrl: './patient-historique.component.html',
  styleUrl: './patient-historique.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientHistoriqueComponent {
  private readonly summaries = inject(PatientSummaryService);
  private readonly history = inject(PatientHistoryService);
  private readonly auth = inject(AuthService);
  private readonly booking = inject(BookingPanelService);
  private readonly recents = inject(RecentPatientsService);
  private readonly destroyRef = inject(DestroyRef);

  /** Code du patient (paramètre de route `:code`). */
  readonly code = input.required<string>();

  protected readonly state = signal<Load>('loading');
  protected readonly summary = signal<PatientSummary | null>(null);
  protected readonly items = signal<HistoryItem[]>([]);
  protected readonly families = signal<HistoryFamilyInfo[]>([]);
  protected readonly family = signal<HistoryFamily | null>(null);
  protected readonly loadingMore = signal(false);
  protected readonly moreFailed = signal(false);
  protected readonly next = signal<string | null>(null);

  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer: IntersectionObserver | null = null;
  /** Numéro de la lecture en cours : une réponse d'un filtre ou d'un patient abandonné est ignorée. */
  private ticket = 0;

  /** Code du dossier conservé (un dossier fusionné s'ouvre sous son code d'origine, les liens visent le bon). */
  protected readonly patientCode = computed(() => this.summary()?.identite.code ?? this.code());
  protected readonly name = computed(() => this.summary()?.identite.nom_complet ?? this.code());
  protected readonly initials = computed(() => {
    const [a = '', b = ''] = (this.summary()?.identite.nom_complet ?? '').split(' ');
    return `${a.charAt(0)}${b.charAt(0)}`;
  });
  protected readonly identity = computed(() => {
    const i = this.summary()?.identite;
    if (!i) return '';
    return [i.age !== null ? `${i.age} ans` : null, i.sexe === 'F' ? 'Femme' : i.sexe === 'M' ? 'Homme' : null].filter(Boolean).join(' · ');
  });
  /** Étape où se trouve le patient aujourd'hui (ruban de parcours de la fiche rapide, selon les droits). */
  protected readonly station = computed(() => this.summary()?.parcours?.find((s) => s.state === 'active') ?? null);
  protected readonly canBook = computed(() => this.auth.hasPermission(Permission.AgendaCreer) && !!this.summary()?.administratif);
  protected readonly days = computed(() => groupByDay(this.items()));

  constructor() {
    effect(() => {
      const code = this.code();
      untracked(() => this.open(code));
    });
    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el || typeof IntersectionObserver === 'undefined') return;
      this.observer = new IntersectionObserver((entries) => entries[0].isIntersecting && this.more());
      this.observer.observe(el);
    });
    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  protected icon(item: HistoryItem): string {
    return FAMILY_VIEW[item.family]?.icon ?? 'history';
  }

  protected heading(day: string): string {
    return dayHeading(day);
  }

  protected link(item: HistoryItem): HistoryLink | null {
    return historyLink(item, this.patientCode(), (p) => this.auth.hasPermission(p));
  }

  protected toneClass(item: HistoryItem): string {
    return item.tone === 'ok' ? 'status--success' : item.tone === 'warn' ? 'status--warning' : item.tone === 'info' ? 'status--info' : '';
  }

  protected choose(family: HistoryFamily | null): void {
    if (this.family() === family) return;
    this.family.set(family);
    this.readFirstPage();
  }

  protected retry(): void {
    this.open(this.code());
  }

  protected book(): void {
    const s = this.summary();
    if (!s?.administratif) return;
    this.booking.openNew({
      patient: {
        code: s.identite.code, nom_complet: s.identite.nom_complet, age: s.identite.age,
        telephone: s.administratif.telephone ?? '', compte_portail: s.administratif.compte_portail,
      },
    });
  }

  /** Ouvre un patient : la fiche rapide (bandeau) puis la première page du fil. */
  private open(code: string): void {
    const mine = ++this.ticket;
    this.state.set('loading');
    this.summary.set(null);
    this.items.set([]);
    this.next.set(null);
    this.family.set(null);
    this.summaries.get(code).subscribe({
      next: (s) => {
        if (mine !== this.ticket) return;
        this.summary.set(s);
        this.recents.remember(s.identite.code, s.identite.nom_complet);
        this.readFirstPage();
      },
      error: (e: HttpErrorResponse) => {
        if (mine === this.ticket) this.state.set(this.failure(e));
      },
    });
  }

  private readFirstPage(): void {
    const mine = ++this.ticket;
    const code = this.summary()?.identite.code ?? this.code();
    this.items.set([]);
    this.next.set(null);
    this.moreFailed.set(false);
    this.state.set('loading');
    this.history.page(code, { family: this.family(), limit: PAGE }).subscribe({
      next: (p) => {
        if (mine !== this.ticket) return;
        this.items.set(p.items);
        this.next.set(p.next);
        this.families.set(p.families);
        this.state.set('ready');
      },
      error: (e: HttpErrorResponse) => {
        if (mine === this.ticket) this.state.set(this.failure(e));
      },
    });
  }

  private more(): void {
    const cursor = this.next();
    if (!cursor || this.loadingMore() || this.state() !== 'ready') return;
    const mine = this.ticket;
    this.loadingMore.set(true);
    this.moreFailed.set(false);
    this.history.page(this.patientCode(), { family: this.family(), before: cursor, limit: PAGE }).subscribe({
      next: (p) => {
        if (mine !== this.ticket) return;
        this.items.update((l) => [...l, ...p.items]);
        this.next.set(p.next);
        this.loadingMore.set(false);
      },
      error: () => {
        // Pas de nouvelle tentative en boucle : un bouton explicite.
        if (mine === this.ticket) this.moreFailed.set(true);
        this.loadingMore.set(false);
      },
    });
  }

  protected retryMore(): void {
    this.moreFailed.set(false);
    this.more();
  }

  private failure(e: HttpErrorResponse): Load {
    return e.status === 404 ? 'notfound' : e.status === 403 ? 'denied' : e.status === 0 ? 'offline' : 'error';
  }
}
