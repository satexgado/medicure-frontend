import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { IMAGING_TONE, ImagingFilter, ImagingOptions, ImagingStatus, PatientHit, QueueRow } from '../data/imaging.model';
import { ImagingService } from '../data/imaging.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

const PAGE_SIZE = 25;

interface Draft {
  patient: PatientHit | null;
  examId: number | null;
  prescriberId: number | null;
  urgent: boolean;
  clinical: string;
  origin: string;
}

/** File des demandes d'imagerie : onglets par statut (avec effectifs), urgences en tête, action suivante par ligne, nouvelle demande dans un tiroir. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-img-demandes',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">Radiographie, échographie</span><h1 class="page__title">Demandes d'imagerie</h1></div>
        @if (canCreate()) { <button type="button" class="btn btn--primary btn--lg" (click)="openDraft()"><mc-icon name="add" aria-hidden="true"></mc-icon>Nouvelle demande</button> }
      </div>
      <div class="img-tabs" role="tablist" aria-label="Statut">
        @for (t of tabs(); track t) {
          <button type="button" role="tab" class="chip" [class.chip--on]="status() === t" [attr.aria-selected]="status() === t" (click)="setStatus(t)">{{ t }}<span class="img-count">{{ counts()[t] ?? 0 }}</span></button>
        }
        <input class="adm-input img-search" type="search" placeholder="Rechercher un patient" aria-label="Rechercher un patient" [value]="q()" (input)="onSearch($any($event.target).value)" />
      </div>
      <section class="panel panel--flush" role="table" aria-label="Demandes">
        <div class="img-row img-row--head" role="row"><span>Patient</span><span>Examen</span><span>Prescripteur</span><span>Créneau</span><span>Statut</span><span></span></div>
        @for (r of rows(); track r.id) {
          <div class="img-row" role="row">
            <span class="img-cell"><strong [mcPatient]="r.patient_code">{{ r.patient }}</strong><small class="adm-muted">{{ r.sub }}</small></span>
            <span class="img-cell"><span><strong>{{ r.exam }}</strong>@if (r.urgent) { <span class="img-urgent">URGENT</span> }</span><small class="adm-muted">{{ r.device_name }}</small></span>
            <span>{{ r.prescriber ?? '—' }}</span>
            <span class="img-cell"><span>{{ r.slot }}</span>@if (r.status === 'Programmé' && !r.patient_notified) { <small class="img-warn">Patient à prévenir</small> }</span>
            <span><span class="img-status" [style.background]="tone[r.status].bg" [style.color]="tone[r.status].fg">{{ r.status }}</span></span>
            <span class="img-actions">@if (r.status === 'Demandé' && r.schedulable === false) { <span class="adm-muted" title="Appareil non équipé : remettez une demande papier à un centre partenaire">Orientation externe</span> }@if (action(r); as a) { <button type="button" class="btn btn--outline" [disabled]="busy()" (click)="run(r)">{{ a }}</button> }@if (r.status === 'Programmé' && canWork()) { <button type="button" class="btn btn--secondary" [disabled]="busy()" (click)="reschedule(r)">Reprogrammer</button> }</span>
          </div>
        } @empty { @if (!loading()) { <p class="bl-empty adm-muted">Aucune demande.</p> } }
        <div #sentinel class="ac-sentinel" aria-hidden="true"></div>
      </section>
      @if (loading()) { <span class="adm-muted" role="status">Chargement…</span> }
    </div>

    @if (draft(); as d) {
      <aside class="adm-drawer" role="dialog" aria-label="Nouvelle demande d'imagerie">
        <div class="adm-drawer__head"><div class="hp-title"><strong>Nouvelle demande</strong></div>
          <button type="button" class="btn btn--ghost" (click)="draft.set(null)"><mc-icon name="close" aria-hidden="true"></mc-icon>Fermer</button></div>
        <div class="adm-drawer__body">
          <div class="hp-field"><span>Patient</span>
            @if (d.patient; as pt) { <div class="hp-picked"><span><strong>{{ pt.name }}</strong><small class="adm-muted"> {{ pt.code }}</small></span><button type="button" class="btn btn--ghost" (click)="edit({ patient: null })">Changer</button></div> }
            @else {
              <input class="adm-input" placeholder="Nom, prénom ou identifiant" aria-label="Rechercher le patient" (input)="findPatient($any($event.target).value)" />
              @for (f of found(); track f.code) { <button type="button" class="hp-pat" (click)="pick(f)"><strong>{{ f.name }}</strong><small class="adm-muted">{{ f.age ?? '?' }} ans · {{ f.code }}</small></button> }
            }
          </div>
          <div class="hp-field"><span>Examen</span><div class="chips">@for (e of options()?.exams; track e.id) { <button type="button" class="chip chip--sm" [class.chip--on]="d.examId === e.id" (click)="edit({ examId: e.id })">{{ e.label }}</button> }</div></div>
          <div class="hp-field"><span>Médecin prescripteur</span><div class="chips">@for (p of options()?.prescribers; track p.id) { <button type="button" class="chip chip--sm" [class.chip--on]="d.prescriberId === p.id" (click)="edit({ prescriberId: p.id })">{{ p.name }}</button> }</div></div>
          <label class="img-check"><input type="checkbox" [checked]="d.urgent" (change)="edit({ urgent: $any($event.target).checked })" /><span>Urgent</span></label>
          <label class="adm-field"><span>Provenance</span><input class="adm-input" placeholder="Ex. consultation, urgences, Ch. 103 A" [value]="d.origin" (input)="edit({ origin: $any($event.target).value })" /></label>
          <label class="adm-field"><span>Renseignements cliniques</span><textarea class="adm-input" rows="3" [value]="d.clinical" (input)="edit({ clinical: $any($event.target).value })"></textarea></label>
        </div>
        <div class="adm-drawer__foot"><button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!draftOk()" [disabled]="!draftOk() || busy()" (click)="create()">Envoyer la demande</button></div>
      </aside>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DemandesComponent {
  private readonly api = inject(ImagingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tone = IMAGING_TONE;
  protected readonly options = signal<ImagingOptions | null>(null);
  protected readonly counts = signal<Partial<Record<string, number>>>({});
  protected readonly rows = signal<QueueRow[]>([]);
  protected readonly status = signal<ImagingFilter>('À traiter');
  protected readonly q = signal('');
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly draft = signal<Draft | null>(null);
  protected readonly found = signal<PatientHit[]>([]);
  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.ImagerieCreer));
  protected readonly canWork = computed(() => this.auth.hasPermission(Permission.ImagerieModifier));
  protected readonly tabs = computed<ImagingFilter[]>(() => ['À traiter', 'Tous', ...(this.options()?.statuses ?? [])]);
  protected readonly draftOk = computed(() => {
    const d = this.draft();
    return !!d && !!d.patient && d.examId !== null && d.prescriberId !== null;
  });

  private page = 1;
  private lastPage = 1;
  private readonly search$ = new Subject<string>();
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer: IntersectionObserver | null = null;
  private findTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    this.loadCounts();
    this.search$
      .pipe(debounceTime(250), distinctUntilChanged(), tap(() => this.reset()), switchMap((q) => this.api.queue(this.status(), q, 1, PAGE_SIZE)), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, true), error: (e) => this.fail(e) });
    this.search$.next('');
    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el) return;
      this.observer = new IntersectionObserver((entries) => entries[0].isIntersecting && this.more());
      this.observer.observe(el);
    });
    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  private loadCounts(): void {
    this.api.counts().subscribe((c) => this.counts.set(c));
  }

  protected setStatus(s: ImagingFilter): void {
    this.status.set(s);
    this.reload();
  }

  protected onSearch(v: string): void {
    this.q.set(v);
    this.search$.next(v);
  }

  private reset(): void {
    this.page = 1;
    this.lastPage = 1;
    this.loading.set(true);
  }

  private reload(): void {
    this.reset();
    this.loadCounts();
    this.api.queue(this.status(), this.q(), 1, PAGE_SIZE).subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, true), error: (e) => this.fail(e) });
  }

  private apply(data: QueueRow[], page: number, last: number, replace: boolean): void {
    this.rows.update((cur) => (replace ? data : [...cur, ...data]));
    this.page = page;
    this.lastPage = last;
    this.loading.set(false);
  }

  private fail(e: unknown): void {
    this.loading.set(false);
    this.toast.error(errorText(e));
  }

  private more(): void {
    if (this.loading() || this.page >= this.lastPage) return;
    this.loading.set(true);
    this.api.queue(this.status(), this.q(), this.page + 1, PAGE_SIZE).subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, false), error: (e) => this.fail(e) });
  }

  /** Action suivante d'une ligne ; réservée à qui travaille l'examen, sauf la lecture d'un compte rendu validé. */
  protected action(r: QueueRow): string {
    if (r.status === 'Validé') return 'Lire';
    if (!this.canWork()) return '';
    if (r.status === 'Demandé' && r.schedulable === false) return ''; // appareil non équipé : orientation externe
    return { Demandé: 'Programmer', Programmé: 'Marquer réalisé', Réalisé: 'Rédiger', 'Compte rendu en cours': 'Continuer', Annulé: '' }[r.status];
  }

  protected reschedule(r: QueueRow): void {
    void this.router.navigate(['/imagerie/programmer', r.id]);
  }

  protected run(r: QueueRow): void {
    if (r.status === 'Demandé') void this.router.navigate(['/imagerie/programmer', r.id]);
    else if (r.status === 'Validé' || r.status === 'Compte rendu en cours') void this.router.navigate(['/imagerie/compte-rendu', r.id]);
    else if (r.status === 'Programmé') {
      this.busy.set(true);
      this.api.perform(r.id).subscribe({
        next: () => {
          this.busy.set(false);
          this.toast.success('Examen réalisé : il peut recevoir ses images.');
          this.reload();
        },
        error: (e) => {
          this.busy.set(false);
          this.toast.error(errorText(e));
        },
      });
    } else {
      this.busy.set(true);
      this.api.openReport(r.id).subscribe({
        next: () => {
          this.busy.set(false);
          void this.router.navigate(['/imagerie/compte-rendu', r.id]);
        },
        error: (e) => {
          this.busy.set(false);
          this.toast.error(errorText(e));
        },
      });
    }
  }

  // ---- Nouvelle demande ----

  protected openDraft(): void {
    this.found.set([]);
    this.draft.set({ patient: null, examId: null, prescriberId: null, urgent: false, clinical: '', origin: '' });
  }

  protected edit(patch: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...patch } : d));
  }

  protected findPatient(q: string): void {
    clearTimeout(this.findTimer);
    if (q.trim().length < 2) {
      this.found.set([]);
      return;
    }
    this.findTimer = setTimeout(() => this.api.patients(q).subscribe((r) => this.found.set(r)), 250);
  }

  protected pick(p: PatientHit): void {
    this.edit({ patient: p });
    this.found.set([]);
  }

  protected create(): void {
    const d = this.draft();
    if (!d || !d.patient || d.examId === null || d.prescriberId === null || this.busy()) return;
    this.busy.set(true);
    this.api.create({ patient: d.patient.code, tariff_id: d.examId, practitioner_id: d.prescriberId, urgent: d.urgent, clinical: d.clinical.trim() || null, origin: d.origin.trim() || null }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.draft.set(null);
        this.toast.success(`Demande ${r.code} envoyée à l'imagerie.`);
        this.reload();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
