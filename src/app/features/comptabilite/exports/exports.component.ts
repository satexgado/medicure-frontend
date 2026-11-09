import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { saveBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { fcfa } from '../../caisse/data/cash.util';
import { ExportOptions, ExportPreview, ExportProfileDef } from '../data/accounting.model';
import { AccountingService } from '../data/accounting.service';

const EXTENSION: Record<string, string> = { sage: 'csv', excel: 'xlsx', syscohada: 'csv', csv: 'csv', fec: 'txt', sage100: 'txt', odoo: 'csv' };
const BOOKS = [['balance', 'Balance générale'], ['ledger', 'Grand livre'], ['journals', 'Journaux']] as const;
const DELIMITERS: Record<string, string> = { ';': 'Point-virgule', ',': 'Virgule', tab: 'Tabulation' };
const ENCODINGS: Record<string, string> = { 'utf-8-bom': 'UTF-8 avec BOM (Excel)', 'utf-8': 'UTF-8', 'windows-1252': 'Windows-1252 (ANSI)' };

interface FormatChoice {
  code: string;
  label: string;
  status: string;
}

/**
 * Exports et états : écritures d'une période dans le format du logiciel du comptable (préréglages, profil personnalisé), balance, grand livre, journaux,
 * quatre états PDF. Le fichier n'est proposé que si les journées de caisse de la période sont clôturées. Les préréglages « à valider » doivent être
 * confirmés avec un fichier d'essai du comptable.
 */
@Component({
  selector: 'app-acc-exports',
  imports: [ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">Écritures comptables et états</span><h1 class="page__title">Exports et rapports</h1></div></div>
      @if (options(); as o) {
        <div class="ac-two">
          <section class="panel bl-stack" aria-label="Export des écritures">
            <strong class="bl-h2">Export des écritures</strong>
            <div class="hp-field"><span>Période</span><div class="chips">@for (p of o.periods; track p.code) { <button type="button" class="chip" [class.chip--on]="period() === p.code" [attr.aria-pressed]="period() === p.code" (click)="period.set(p.code)">{{ p.label }}</button> }</div></div>
            <div class="hp-field"><span>Format (logiciel du comptable)</span>
              <div class="chips">@for (f of formats(); track f.code) { <button type="button" class="chip" [class.chip--on]="format() === f.code" [attr.aria-pressed]="format() === f.code" (click)="format.set(f.code)">{{ f.label }}</button> }</div>
              @if (current(); as c) { <small class="adm-muted">@if (c.status === 'à valider') { Disposition à valider avec un fichier d'essai de votre comptable avant tout usage. } @else if (c.status === 'sûr') { Format lisible par tout comptable. } @else if (c.status === 'personnalisé') { Profil enregistré. }</small> }
            </div>
            @if (preview(); as p) {
              <div class="bl-note" [class.bl-note--ok]="p.ready" [class.bl-note--warn]="!p.ready" role="status"><span class="material-symbols-outlined" aria-hidden="true">{{ p.ready ? 'task_alt' : 'lock_clock' }}</span>
                {{ p.ready ? labelOf(period()) + ' · ' + (current()?.label ?? '') + ' · ' + p.count + ' écriture(s) équilibrées (' + fcfa(p.debit) + ').' : p.message }}</div>
            }
            @if (canExport()) {
              <div class="bl-row-end">
                <button type="button" class="btn btn--secondary" (click)="openProfile()"><span class="material-symbols-outlined" aria-hidden="true">tune</span>Nouveau profil</button>
                @if (customId() !== null) { <button type="button" class="btn btn--ghost" (click)="removeProfile()">Supprimer ce profil</button> }
                <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!preview()?.ready || !preview()?.count" [disabled]="!preview()?.ready || !preview()?.count || busy()" (click)="exportEntries()"><span class="material-symbols-outlined" aria-hidden="true">download</span>Générer le fichier d'écritures</button>
              </div>
            }
            <small class="adm-muted">Plan de comptes à faire valider par le comptable (écran « Plan de comptes »). Aucune TVA n'est modélisée.</small>
          </section>
          <section class="panel bl-stack" aria-label="États">
            <strong class="bl-h2">États</strong>
            @for (r of reportList(); track r.code) {
              <div class="ac-report"><span class="material-symbols-outlined" aria-hidden="true">description</span><span class="ac-grow">{{ r.label }}</span>
                @if (canExport()) { <button type="button" class="btn btn--outline" [disabled]="busy()" [attr.aria-label]="'Exporter « ' + r.label + ' » en PDF'" (click)="exportReport(r.code)">PDF</button> }</div>
            }
            @for (b of books; track b[0]) {
              <div class="ac-report"><span class="material-symbols-outlined" aria-hidden="true">menu_book</span><span class="ac-grow">{{ b[1] }}</span>
                @if (canExport()) {
                  <button type="button" class="btn btn--outline" [disabled]="busy()" [attr.aria-label]="b[1] + ' en Excel'" (click)="exportBook(b[0], 'xlsx')">Excel</button>
                  <button type="button" class="btn btn--outline" [disabled]="busy()" [attr.aria-label]="b[1] + ' en PDF'" (click)="exportBook(b[0], 'pdf')">PDF</button>
                }</div>
            }
            @if (canPayroll()) {
              <div class="ac-report"><span class="material-symbols-outlined" aria-hidden="true">groups</span><span class="ac-grow">Charge de personnel du mois (honoraires et gardes de la RH)</span>
                <button type="button" class="btn btn--outline" [disabled]="busy()" (click)="payroll()">Enregistrer</button></div>
            }
            <small class="adm-muted">Période : {{ labelOf(period()) }}. La charge de personnel se saisit une fois par mois, calculée par la RH.</small>
          </section>
        </div>
      }
    </div>
    @if (profileOpen()) {
      <app-confirm-modal title="Nouveau profil d'export" confirmLabel="Enregistrer le profil" [busy]="!profileValid() || busy()" (confirmed)="saveProfile()" (cancelled)="profileOpen.set(false)">
        <span class="bl-stack">
          <label class="adm-field"><span>Nom du profil</span><input class="adm-input" placeholder="Mon logiciel" [value]="pName()" (input)="pName.set($any($event.target).value)" /></label>
          <span class="hp-field"><span>Séparateur</span><span class="chips">@for (d of delimiters; track d[0]) { <button type="button" class="chip chip--sm" [class.chip--on]="pDelimiter() === d[0]" (click)="pDelimiter.set(d[0])">{{ d[1] }}</button> }</span></span>
          <span class="hp-field"><span>Encodage</span><span class="chips">@for (d of encodings; track d[0]) { <button type="button" class="chip chip--sm" [class.chip--on]="pEncoding() === d[0]" (click)="pEncoding.set(d[0])">{{ d[1] }}</button> }</span></span>
          <span class="hp-field"><span>Date</span><span class="chips">@for (d of dateFormats(); track d[0]) { <button type="button" class="chip chip--sm" [class.chip--on]="pDate() === d[0]" (click)="pDate.set(d[0])">{{ d[1] }}</button> }</span></span>
          <label class="hr-check"><input type="checkbox" [checked]="pHeader()" (change)="pHeader.set($any($event.target).checked)" /> Ligne d'en-tête</label>
          <label class="hr-check"><input type="checkbox" [checked]="pDecimals()" (change)="pDecimals.set($any($event.target).checked)" /> Deux décimales (virgule)</label>
          <span class="hp-field"><span>Colonnes, dans l'ordre choisi</span>
            <span class="chips">@for (c of columnList(); track c[0]) { <button type="button" class="chip chip--sm" [class.chip--on]="pColumns().includes(c[0])" (click)="toggleColumn(c[0])">{{ c[1] }}{{ pColumns().includes(c[0]) ? ' · ' + (pColumns().indexOf(c[0]) + 1) : '' }}</button> }</span></span>
        </span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExportsComponent {
  private readonly api = inject(AccountingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly books = BOOKS;
  protected readonly delimiters = Object.entries(DELIMITERS);
  protected readonly encodings = Object.entries(ENCODINGS);
  protected readonly options = signal<ExportOptions | null>(null);
  protected readonly period = signal('');
  protected readonly format = signal('sage');
  protected readonly preview = signal<ExportPreview | null>(null);
  protected readonly busy = signal(false);
  protected readonly profileOpen = signal(false);
  protected readonly pName = signal('');
  protected readonly pDelimiter = signal(';');
  protected readonly pEncoding = signal('utf-8-bom');
  protected readonly pDate = signal('d/m/Y');
  protected readonly pHeader = signal(true);
  protected readonly pDecimals = signal(false);
  protected readonly pColumns = signal<string[]>(['date', 'journal', 'account', 'label', 'debit', 'credit']);

  protected readonly canExport = computed(() => this.auth.hasPermission(Permission.ComptabiliteExporter));
  protected readonly canPayroll = computed(() => this.auth.hasPermission(Permission.ComptabiliteCreer) && this.auth.hasPermission(Permission.RhExporter));
  protected readonly formats = computed<FormatChoice[]>(() => {
    const o = this.options();
    if (!o) return [];
    return [
      ...Object.entries(o.formats).map(([code, label]) => ({ code, label, status: 'sûr' })),
      ...o.presets.map((p) => ({ code: p.key, label: p.label, status: p.status })),
      ...o.profiles.map((p) => ({ code: p.key, label: p.label, status: p.status })),
    ];
  });
  protected readonly current = computed(() => this.formats().find((f) => f.code === this.format()) ?? null);
  protected readonly customId = computed(() => (this.format().startsWith('profile:') ? Number(this.format().slice(8)) : null));
  protected readonly reportList = computed(() => Object.entries(this.options()?.reports ?? {}).map(([code, label]) => ({ code, label })));
  protected readonly dateFormats = computed(() => Object.entries(this.options()?.date_formats ?? {}));
  protected readonly columnList = computed(() => Object.entries(this.options()?.columns ?? {}));
  protected readonly profileValid = computed(() => this.pName().trim().length >= 3 && this.pColumns().length >= 2);

  constructor() {
    this.loadOptions(true);
    effect(() => {
      const p = this.period();
      if (!p) return;
      this.preview.set(null);
      this.api.exportPreview(p).subscribe({ next: (r) => this.preview.set(r), error: (e) => this.toast.error(errorText(e)) });
    });
  }

  private loadOptions(first = false): void {
    this.api.exportOptions().subscribe({
      next: (o) => {
        this.options.set(o);
        if (first) this.period.set(o.periods[1]?.code ?? o.periods[0].code);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected labelOf(code: string): string {
    return this.options()?.periods.find((p) => p.code === code)?.label ?? code;
  }

  private fileName(): string {
    const code = this.format();
    return `ecritures-${this.period()}-${code.replace(':', '-')}.${EXTENSION[code] ?? 'csv'}`;
  }

  protected exportEntries(): void {
    this.busy.set(true);
    this.api.download('export', this.period(), this.format()).subscribe({
      next: (blob) => {
        this.busy.set(false);
        saveBlob(blob, this.fileName());
        this.toast.success(`Fichier d'écritures généré : ${this.labelOf(this.period())} (${this.current()?.label}).`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e, "Le fichier d'écritures n'a pas pu être généré."));
      },
    });
  }

  protected exportReport(code: string): void {
    this.busy.set(true);
    this.api.download(`reports/${code}`, this.period()).subscribe({
      next: (blob) => {
        this.busy.set(false);
        saveBlob(blob, `${code}-${this.period()}.pdf`);
        this.toast.success(`« ${this.options()?.reports[code]} » exporté en PDF.`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e, "L'état n'a pas pu être généré."));
      },
    });
  }

  protected exportBook(kind: 'balance' | 'ledger' | 'journals', format: 'xlsx' | 'pdf'): void {
    this.busy.set(true);
    this.api.book(kind, this.period(), format).subscribe({
      next: (blob) => {
        this.busy.set(false);
        saveBlob(blob, `${kind}-${this.period()}.${format}`);
        this.toast.success('État exporté.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e, "L'état n'a pas pu être généré."));
      },
    });
  }

  protected payroll(): void {
    const month = this.period();
    if (!/^\d{4}-\d{2}$/.test(month)) {
      this.toast.error('Choisissez un mois (pas un trimestre) pour enregistrer la charge de personnel.');
      return;
    }
    this.busy.set(true);
    this.api.payroll(month).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.toast.success(`${r.label} enregistrée (${fcfa(r.amount)}), à payer dans « Fournisseurs ».`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected openProfile(): void {
    this.pName.set('');
    this.profileOpen.set(true);
  }

  protected toggleColumn(key: string): void {
    this.pColumns.update((c) => (c.includes(key) ? c.filter((k) => k !== key) : [...c, key]));
  }

  protected saveProfile(): void {
    if (!this.profileValid() || this.busy()) return;
    const def: ExportProfileDef = {
      delimiter: this.pDelimiter(), encoding: this.pEncoding(), date_format: this.pDate(), decimals: this.pDecimals() ? 2 : 0, decimal_sep: this.pDelimiter() === ',' ? '.' : ',',
      header: this.pHeader(), eol: 'crlf', columns: this.pColumns().map((key) => ({ key, header: this.options()?.columns[key] ?? key })),
    };
    this.busy.set(true);
    this.api.saveProfile(this.pName().trim(), def).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.profileOpen.set(false);
        this.toast.success(`Profil « ${p.name} » enregistré.`);
        this.loadOptions();
        this.format.set(`profile:${p.id}`);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected removeProfile(): void {
    const id = this.customId();
    if (id === null) return;
    this.api.deleteProfile(id).subscribe({
      next: () => {
        this.format.set('sage');
        this.toast.success('Profil supprimé.');
        this.loadOptions();
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
