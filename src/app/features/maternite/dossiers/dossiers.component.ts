import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { Board, BoardRow, MaternityOptions, PatientHit } from '../data/maternity.model';
import { MaternityService } from '../data/maternity.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Draft {
  patient: PatientHit | null;
  due: string;
  gravida: string;
  para: string;
  group: string | null;
}

/** Dossiers de la maternité : salle de naissance, suivi prénatal, post-partum récent ; ouverture d'un suivi de grossesse. */
@Component({
  imports: [IconComponent],
  selector: 'app-mat-dossiers',
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">Salle de naissance, suivi prénatal, post-partum</span><h1 class="page__title">Maternité</h1></div>
        @if (canCreate()) { <button type="button" class="btn btn--primary btn--lg" (click)="openDraft()"><mc-icon name="add" aria-hidden="true"></mc-icon>Ouvrir un suivi de grossesse</button> }
      </div>
      @if (board(); as b) {
        @for (s of sections(b); track s.title) {
          <section class="bl-stack" [attr.aria-label]="s.title">
            <h2 class="bl-h2">{{ s.title }} <span class="adm-muted">· {{ s.rows.length }}</span></h2>
            <div class="mat-cards">
              @for (r of s.rows; track r.id) {
                <button type="button" class="mat-card" [class.mat-card--on]="r.active_labor" (click)="open(r)">
                  <strong>{{ r.name }}</strong><span class="adm-muted">{{ r.sub }}</span><span class="mat-card__stage">{{ r.detail }}</span>
                </button>
              } @empty { <p class="adm-muted">Aucun dossier.</p> }
            </div>
          </section>
        }
      }
    </div>

    @if (draft(); as d) {
      <aside class="adm-drawer" role="dialog" aria-label="Ouvrir un suivi de grossesse">
        <div class="adm-drawer__head"><div class="hp-title"><strong>Ouvrir un suivi de grossesse</strong></div>
          <button type="button" class="btn btn--ghost" (click)="draft.set(null)"><mc-icon name="close" aria-hidden="true"></mc-icon>Fermer</button></div>
        <div class="adm-drawer__body">
          <div class="hp-field"><span>Patiente</span>
            @if (d.patient; as pt) { <div class="hp-picked"><span><strong>{{ pt.name }}</strong><small class="adm-muted"> {{ pt.code }}</small></span><button type="button" class="btn btn--ghost" (click)="edit({ patient: null })">Changer</button></div> }
            @else {
              <input class="adm-input" placeholder="Nom, prénom ou identifiant" aria-label="Rechercher la patiente" (input)="find($any($event.target).value)" />
              @for (f of found(); track f.code) { <button type="button" class="hp-pat" (click)="pick(f)"><strong>{{ f.name }}</strong><small class="adm-muted">{{ f.age ?? '?' }} ans · {{ f.code }}</small></button> }
            }
          </div>
          <label class="adm-field"><span>Date prévue d'accouchement</span><input class="adm-input" type="date" [value]="d.due" (change)="edit({ due: $any($event.target).value })" /></label>
          <div class="mat-two"><label class="adm-field"><span>Gestité (G)</span><input class="adm-input" inputmode="numeric" [value]="d.gravida" (input)="edit({ gravida: $any($event.target).value })" /></label>
            <label class="adm-field"><span>Parité avant celle-ci (P)</span><input class="adm-input" inputmode="numeric" [value]="d.para" (input)="edit({ para: $any($event.target).value })" /></label></div>
          <div class="hp-field"><span>Groupe sanguin</span><div class="chips">@for (g of options()?.blood_groups; track g) { <button type="button" class="chip chip--sm" [class.chip--on]="d.group === g" (click)="edit({ group: d.group === g ? null : g })">{{ g }}</button> }</div></div>
        </div>
        <div class="adm-drawer__foot"><button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!draftOk()" [disabled]="!draftOk() || busy()" (click)="create()">Ouvrir le suivi</button></div>
      </aside>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DossiersComponent {
  private readonly api = inject(MaternityService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly board = signal<Board | null>(null);
  protected readonly options = signal<MaternityOptions | null>(null);
  protected readonly draft = signal<Draft | null>(null);
  protected readonly found = signal<PatientHit[]>([]);
  protected readonly busy = signal(false);
  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.MaterniteCreer));
  protected readonly draftOk = computed(() => {
    const d = this.draft();
    return !!d && !!d.patient && !!d.due && Number(d.gravida) >= 1 && d.para !== '' && Number(d.para) >= 0 && Number(d.para) < Number(d.gravida);
  });
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    this.api.board().subscribe({ next: (b) => this.board.set(b), error: (e) => this.toast.error(errorText(e)) });
  }

  protected sections(b: Board): { title: string; rows: BoardRow[] }[] {
    return [
      { title: 'En salle de naissance', rows: b.labor },
      { title: 'Suivi prénatal', rows: b.prenatal },
      { title: 'Post-partum (10 derniers jours)', rows: b.postpartum },
    ];
  }

  protected open(r: BoardRow): void {
    void this.router.navigate(['/maternite/dossier', r.id, r.tab]);
  }

  protected openDraft(): void {
    this.found.set([]);
    this.draft.set({ patient: null, due: '', gravida: '', para: '', group: null });
  }

  protected edit(patch: Partial<Draft>): void {
    this.draft.update((d) => (d ? { ...d, ...patch } : d));
  }

  protected find(q: string): void {
    clearTimeout(this.timer);
    if (q.trim().length < 2) {
      this.found.set([]);
      return;
    }
    this.timer = setTimeout(() => this.api.patients(q).subscribe((r) => this.found.set(r)), 250);
  }

  protected pick(p: PatientHit): void {
    this.edit({ patient: p });
    this.found.set([]);
  }

  protected create(): void {
    const d = this.draft();
    if (!d || !d.patient || !this.draftOk()) return;
    this.busy.set(true);
    this.api.open({ patient: d.patient.code, due_on: d.due, gravida: Number(d.gravida), para: Number(d.para), blood_group: d.group }).subscribe({
      next: (f) => {
        this.busy.set(false);
        this.draft.set(null);
        this.toast.success('Suivi de grossesse ouvert.');
        void this.router.navigate(['/maternite/dossier', f.id, 'suivi']);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
