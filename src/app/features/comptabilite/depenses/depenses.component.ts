import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { fcfa, toAmount } from '../../caisse/data/cash.util';
import { ExpenseRow, ExportOptions } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface ExpenseForm {
  category: string;
  label: string;
  supplier: string;
  amount: string;
  /** TVA incluse dans le montant (facultatif) : n'est utilisée que si la TVA est activée en comptabilité. */
  vat: string;
  due: string;
  mode: string;
}

const PAGE_SIZE = 25;

/** Dépenses : liste paginée (défilement infini) filtrée par recherche et catégorie, et saisie d'une dépense avec sa pièce justificative. Sans échéance, elle est réglée à la saisie. */
@Component({
  imports: [IconComponent],
  selector: 'app-acc-depenses',
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">{{ total() }} dépense(s)</span><h1 class="page__title">Dépenses</h1></div></div>
      <div class="ac-split">
        <section class="bl-stack" aria-label="Liste des dépenses">
          <div class="ac-filters">
            <input class="adm-input" type="search" placeholder="Rechercher (libellé, fournisseur, référence)" aria-label="Rechercher une dépense" [value]="q()" (input)="onSearch($any($event.target).value)" />
            <div class="chips">
              <button type="button" class="chip chip--sm" [class.chip--on]="!category()" (click)="setCategory(null)">Toutes</button>
              @for (c of options()?.categories; track c) { <button type="button" class="chip chip--sm" [class.chip--on]="category() === c" (click)="setCategory(c)">{{ c }}</button> }
            </div>
          </div>
          <div class="panel panel--flush" role="table" aria-label="Dépenses">
            <div class="ac-row ac-row--exp ac-row--head" role="row"><span>Date</span><span>Libellé</span><span>Catégorie</span><span class="ac-num">Montant</span><span>Échéance</span><span></span></div>
            @for (e of rows(); track e.id) {
              <div class="ac-row ac-row--exp" role="row">
                <span>{{ e.date }}</span>
                <span class="ac-cell"><strong>{{ e.label }}</strong><small class="adm-muted">{{ e.supplier ?? '—' }}{{ e.reference ? ' · ' + e.reference : '' }}</small></span>
                <span>{{ e.category }}</span>
                <span class="ac-num">{{ fcfa(e.amount) }}</span>
                <span [class.ac-late]="e.due_late">{{ e.due ?? 'Réglée' }}</span>
                @if (e.has_attachment) { <a class="ac-pj" [href]="attachmentUrl(e.id)" [attr.title]="'Pièce jointe : ' + e.attachment_name" [attr.aria-label]="'Télécharger la pièce de ' + e.label"><mc-icon name="attach_file" aria-hidden="true"></mc-icon></a> }
                @else { <span class="ac-pj ac-pj--missing" title="Pièce justificative manquante" role="img" aria-label="Pièce justificative manquante"><mc-icon name="warning" aria-hidden="true"></mc-icon></span> }
              </div>
            } @empty { @if (!loading()) { <p class="bl-empty adm-muted">Aucune dépense.</p> } }
            <div #sentinel class="ac-sentinel" aria-hidden="true"></div>
          </div>
          @if (loading()) { <span class="adm-muted" role="status">Chargement…</span> }
        </section>

        @if (canCreate()) {
          <form class="panel bl-stack ac-form" aria-label="Saisir une dépense" (submit)="$event.preventDefault(); save()">
            <strong class="bl-h2">Saisir une dépense</strong>
            <div class="chips">@for (c of options()?.categories; track c) { <button type="button" class="chip chip--sm" [class.chip--on]="form().category === c" [attr.aria-pressed]="form().category === c" (click)="edit({ category: c })">{{ c }}</button> }</div>
            <label class="adm-field"><span>Libellé</span><input class="adm-input" placeholder="Ex. Réactifs hématologie" [value]="form().label" (input)="edit({ label: $any($event.target).value })" /></label>
            <label class="adm-field"><span>Fournisseur</span><input class="adm-input" placeholder="Ex. BioMali" list="dep-suppliers" [value]="form().supplier" (input)="edit({ supplier: $any($event.target).value })" /><datalist id="dep-suppliers">@for (n of options()?.suppliers; track n) { <option [value]="n"></option> }</datalist></label>
            <label class="adm-field"><span>Montant (FCFA)</span><input class="adm-input" inputmode="numeric" placeholder="0" [value]="form().amount" (input)="edit({ amount: $any($event.target).value })" /></label>
            <label class="adm-field"><span>dont TVA (FCFA, facultatif)</span><input class="adm-input" inputmode="numeric" placeholder="0" [value]="form().vat" (input)="edit({ vat: $any($event.target).value })" /></label>
            <label class="adm-field"><span>Échéance (vide = réglée à la saisie)</span><input class="adm-input" type="date" [value]="form().due" (change)="edit({ due: $any($event.target).value })" /></label>
            @if (!form().due) {
              <div class="hp-field"><span>Réglée en</span><div class="chips">@for (m of options()?.payment_modes; track m) { <button type="button" class="chip chip--sm" [class.chip--on]="form().mode === m" (click)="edit({ mode: m })">{{ m }}</button> }</div></div>
            }
            <div class="hp-field"><span>Pièce justificative (PDF, JPEG ou PNG{{ maxMb() ? ', ' + maxMb() + ' Mo' : '' }})</span>
              <input #file type="file" accept="application/pdf,image/jpeg,image/png" class="ac-file" aria-label="Joindre la pièce" (change)="pick($any($event.target).files?.[0] ?? null)" />
              <button type="button" class="btn btn--outline" (click)="file.click()"><mc-icon [name]="attachment() ? 'check_circle' : 'attach_file'" aria-hidden="true"></mc-icon>{{ attachment() ? attachment()!.name : 'Joindre la pièce (photo ou PDF)' }}</button></div>
            <button type="submit" class="btn btn--primary btn--lg" [class.btn--off]="!valid()" [disabled]="!valid() || busy()">Enregistrer la dépense</button>
          </form>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DepensesComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly fcfa = fcfa;
  protected readonly options = signal<ExportOptions | null>(null);
  protected readonly maxMb = computed(() => Math.round((this.options()?.attachment_max_bytes ?? 0) / (1024 * 1024)));
  protected readonly rows = signal<ExpenseRow[]>([]);
  protected readonly total = signal(0);
  protected readonly loading = signal(false);
  protected readonly q = signal('');
  protected readonly category = signal<string | null>(null);
  protected readonly attachment = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.ComptabiliteCreer));
  protected readonly form = signal<ExpenseForm>({ category: 'Pharmacie', label: '', supplier: '', amount: '', vat: '', due: '', mode: 'Espèces' });
  protected readonly valid = computed(() => {
    const f = this.form();
    return f.label.trim().length >= 2 && toAmount(f.amount) > 0;
  });

  private page = 1;
  private lastPage = 1;
  private readonly search$ = new Subject<string>();
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer: IntersectionObserver | null = null;

  constructor() {
    this.api.exportOptions().subscribe((o) => this.options.set(o));
    this.search$
      .pipe(debounceTime(250), distinctUntilChanged(), tap(() => this.reset()), switchMap((q) => this.api.expenses(q, this.category(), 1, PAGE_SIZE)), takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, r.meta.total, true), error: (e) => this.fail(e) });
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

  protected attachmentUrl(id: number): string {
    return this.api.attachmentUrl(id);
  }

  protected onSearch(v: string): void {
    this.q.set(v);
    this.search$.next(v);
  }

  protected setCategory(c: string | null): void {
    this.category.set(c);
    this.reload();
  }

  private reset(): void {
    this.page = 1;
    this.lastPage = 1;
    this.loading.set(true);
  }

  private reload(): void {
    this.reset();
    this.api.expenses(this.q(), this.category(), 1, PAGE_SIZE).subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, r.meta.total, true), error: (e) => this.fail(e) });
  }

  private apply(data: ExpenseRow[], page: number, last: number, total: number, replace: boolean): void {
    this.rows.update((cur) => (replace ? data : [...cur, ...data]));
    this.page = page;
    this.lastPage = last;
    this.total.set(total);
    this.loading.set(false);
  }

  private fail(e: unknown): void {
    this.loading.set(false);
    this.toast.error(errorText(e));
  }

  private more(): void {
    if (this.loading() || this.page >= this.lastPage) return;
    this.loading.set(true);
    this.api.expenses(this.q(), this.category(), this.page + 1, PAGE_SIZE).subscribe({ next: (r) => this.apply(r.data, r.meta.current_page, r.meta.last_page, r.meta.total, false), error: (e) => this.fail(e) });
  }

  protected edit(patch: Partial<ExpenseForm>): void {
    this.form.update((f) => ({ ...f, ...patch }));
  }

  protected pick(file: File | null): void {
    const max = this.options()?.attachment_max_bytes;
    if (file && max && file.size > max) {
      this.toast.error(`Pièce jointe : ${this.maxMb()} Mo au maximum.`);
      return;
    }
    this.attachment.set(file);
  }

  protected save(): void {
    if (!this.valid() || this.busy()) return;
    const f = this.form();
    this.busy.set(true);
    this.api.createExpense({ label: f.label.trim(), supplier: f.supplier, category: f.category, amount: toAmount(f.amount), vat_amount: toAmount(f.vat) || null, due_on: f.due || null, mode: f.mode, attachment: this.attachment() }).subscribe({
      next: () => {
        this.busy.set(false);
        this.form.set({ category: f.category, label: '', supplier: '', amount: '', vat: '', due: '', mode: f.mode });
        this.attachment.set(null);
        this.toast.success('Dépense enregistrée.');
        this.reload();
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
