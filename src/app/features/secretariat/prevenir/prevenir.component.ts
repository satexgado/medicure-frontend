import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, HostListener, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { addDays, dayShort, localToday } from '../../../core/utils/time.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';
import { CallBack, CallCounts, CallKind, CallOutcome, CallResult, CallView } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { BookingPanelService } from '../data/booking-panel.service';
import { appointmentWhen, orderQueue, outcomeByKey, telHref } from './call-desk.util';

const EMPTY: CallCounts = { ready: 0, change: 0, reminder: 0, later: 0, past: 0, done: 0, first: null };

/**
 * Poste d'appels du secrétariat (« À prévenir »). Une seule chose à l'écran : LE prochain patient à appeler, le numéro en grand
 * (lien `tel:`), ce qu'il faut lui annoncer, puis l'issue en un geste (touches 1-2-3). La file ne contient que des appels encore utiles
 * (rendez-vous à venir), le plus proche d'abord ; « Pas de réponse » la fait revenir plus tard ; l'issue se rouvre d'un clic.
 */
@Component({
  imports: [PatientLinkDirective, IconComponent, RouterLink, ConfirmModalComponent],
  selector: 'app-prevenir',
  templateUrl: './prevenir.component.html',
  styleUrl: './prevenir.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrevenirComponent {
  private readonly agenda = inject(AgendaService);
  private readonly panel = inject(BookingPanelService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly view = signal<CallView>('todo');
  protected readonly kind = signal<CallKind | null>(null);
  protected readonly rows = signal<CallBack[]>([]);
  protected readonly counts = signal<CallCounts>(EMPTY);
  protected readonly outcomes = signal<CallOutcome[]>([]);
  protected readonly total = signal(0);
  protected readonly loaded = signal(false);
  protected readonly loadingMore = signal(false);
  protected readonly failed = signal(false);
  protected readonly busy = signal(false);
  protected readonly picked = signal<number | null>(null);
  protected readonly skipped = signal<ReadonlySet<number>>(new Set());
  /** Dernier essai enregistré : à l'écran jusqu'au suivant, avec son « Annuler » (erreur de clic). */
  protected readonly last = signal<{ row: CallBack; outcome: CallOutcome } | null>(null);
  protected readonly confirmDismiss = signal(false);

  protected readonly canAct = computed(() => this.auth.hasPermission(Permission.AgendaModifier));
  protected readonly canFixFile = computed(() => this.auth.hasPermission(Permission.DossierAdminModifier));
  protected readonly queue = computed(() => orderQueue(this.rows(), this.skipped()));
  protected readonly focus = computed(() => {
    const q = this.queue();

    return (this.picked() !== null ? q.find((r) => r.id === this.picked()) : null) ?? q[0] ?? null;
  });
  protected readonly rest = computed(() => this.queue().filter((r) => r.id !== this.focus()?.id));
  protected readonly more = computed(() => this.rows().length < this.total());

  private page = 1;
  private busyLoad = false;
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private readonly card = viewChild<ElementRef<HTMLElement>>('card');
  private observer: IntersectionObserver | null = null;

  constructor() {
    effect(() => {
      this.panel.version();
      untracked(() => this.reload());
    });
    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el) return;
      this.observer = new IntersectionObserver((e) => e[0].isIntersecting && this.loadMore());
      this.observer.observe(el);
    });
    // Un « pas de réponse » revient à l'heure dite : la file se relit chaque minute, onglet visible.
    const timer = setInterval(() => document.visibilityState === 'visible' && !this.busy() && this.reload(true), 60_000);
    this.destroyRef.onDestroy(() => {
      clearInterval(timer);
      this.observer?.disconnect();
    });
  }

  protected tel(c: CallBack): string | null {
    return telHref(c.patient.telephone);
  }

  protected when(c: CallBack): { label: string; in: string | null } | null {
    const today = localToday();

    return c.appointment ? appointmentWhen(c.appointment, today, addDays(today, 1), dayShort) : null;
  }

  protected position(): string {
    const i = this.queue().findIndex((r) => r.id === this.focus()?.id) + 1;

    return `Appel ${i} sur ${this.counts()[this.kind() ?? 'ready'] ?? this.counts().ready}`;
  }

  protected kindLabel(c: CallBack): string {
    return c.kind === 'reminder' ? 'Rappel de la veille' : 'Rendez-vous modifié ou annulé';
  }

  protected outcomeLabel(key: string | null): string {
    return this.outcomes().find((o) => o.key === key)?.label ?? '';
  }

  protected setView(v: CallView): void {
    this.view.set(v);
    this.kind.set(null);
    this.picked.set(null);
    this.reload();
  }

  protected setKind(k: CallKind | null): void {
    this.kind.set(k);
    this.picked.set(null);
    this.reload();
  }

  protected pick(c: CallBack): void {
    this.picked.set(c.id);
    this.skipped.update((s) => {
      const n = new Set(s);
      n.delete(c.id);

      return n;
    });
    queueMicrotask(() => this.card()?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }

  /** « Passer » : l'appel descend en fin de file pour cette session, il reste à faire. */
  protected skip(c: CallBack): void {
    this.skipped.update((s) => new Set(s).add(c.id));
    this.picked.set(null);
  }

  protected record(c: CallBack, o: CallOutcome): void {
    if (this.busy() || !this.canAct()) return;
    this.busy.set(true);
    this.agenda.callAttempt(c.id, o.key).subscribe({
      next: (r) => this.recorded(c, o, r),
      error: (e) => this.failure(e),
    });
  }

  protected reopen(c: CallBack): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.agenda.callReopen(c.id).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.last.set(null);
        this.applyCounts(r.counts);
        this.picked.set(r.row.id);
        this.view.set('todo');
        this.kind.set(null);
        this.reload();
      },
      error: (e) => this.failure(e),
    });
  }

  protected dismissPast(): void {
    this.busy.set(true);
    this.agenda.callDismissPast().subscribe({
      next: (r) => {
        this.busy.set(false);
        this.confirmDismiss.set(false);
        this.applyCounts(r.counts);
        this.toast.success(`${r.dismissed} appel(s) classé(s) sans suite.`);
      },
      error: (e) => {
        this.confirmDismiss.set(false);
        this.failure(e);
      },
    });
  }

  /** Touches 1, 2, 3 = les issues dans l'ordre ; S = passer. Jamais pendant une saisie, une fenêtre ouverte ou avec un modificateur. */
  @HostListener('document:keydown', ['$event'])
  protected onKey(e: KeyboardEvent): void {
    const t = e.target instanceof Element ? e.target : null;
    if (e.ctrlKey || e.metaKey || e.altKey || this.view() !== 'todo' || !this.canAct() || this.confirmDismiss()) return;
    if (t?.closest('input, textarea, select, [contenteditable], [role="dialog"], [role="menu"]')) return;
    const c = this.focus();
    if (!c || this.busy()) return;
    if (e.key.toLowerCase() === 's') {
      e.preventDefault();
      this.skip(c);
      return;
    }
    const key = outcomeByKey(this.outcomes().map((o) => o.key), e.key);
    const outcome = this.outcomes().find((o) => o.key === key);
    if (outcome) {
      e.preventDefault();
      this.record(c, outcome);
    }
  }

  private recorded(c: CallBack, o: CallOutcome, r: CallResult): void {
    this.busy.set(false);
    this.last.set({ row: r.row, outcome: o });
    this.picked.set(null);
    this.rows.update((rows) => rows.filter((x) => x.id !== c.id));
    this.total.update((n) => Math.max(0, n - 1));
    this.applyCounts(r.counts);
    // File presque vide alors qu'il en reste : on relit au lieu de faire attendre.
    if (this.rows().length <= 3 && this.total() > this.rows().length) this.reload(true);
  }

  private failure(e: unknown): void {
    this.busy.set(false);
    this.toast.error(errorText(e, "L'appel n'a pas pu être enregistré."));
    this.reload(true);
  }

  private applyCounts(c: CallCounts): void {
    this.counts.set(c);
    this.agenda.applyCallCounts(c);
  }

  /** Première page (remplace la liste) ; `silent` garde la liste affichée jusqu'à la réponse. */
  private reload(silent = false): void {
    this.page = 1;
    this.agenda.callDesk(this.view(), this.kind(), 1).subscribe({
      next: (r) => {
        this.rows.set(r.rows);
        this.total.set(r.meta.total);
        this.outcomes.set(r.outcomes);
        this.applyCounts(r.counts);
        this.loaded.set(true);
        this.failed.set(false);
      },
      error: () => {
        if (!silent || !this.loaded()) this.failed.set(true);
      },
    });
  }

  private loadMore(): void {
    if (this.busyLoad || !this.more()) return;
    this.busyLoad = true;
    this.loadingMore.set(true);
    this.agenda.callDesk(this.view(), this.kind(), this.page + 1).subscribe({
      next: (r) => {
        this.page = r.meta.page;
        const seen = new Set(this.rows().map((x) => x.id));
        this.rows.update((rows) => [...rows, ...r.rows.filter((x) => !seen.has(x.id))]);
        this.total.set(r.meta.total);
        this.busyLoad = false;
        this.loadingMore.set(false);
      },
      error: () => {
        this.busyLoad = false;
        this.loadingMore.set(false);
      },
    });
  }
}
