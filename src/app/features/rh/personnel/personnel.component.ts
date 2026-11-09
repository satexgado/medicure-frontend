import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { Credential, CredentialBlock, CredentialState, HrOptions, StaffRow } from '../data/hr.model';
import { HrService } from '../data/hr.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const STATE_ICON: Record<CredentialState, string> = { ok: 'verified', soon: 'schedule', expired: 'error' };
const STATE_LABEL: Record<CredentialState, string> = { ok: 'À jour', soon: 'Expire bientôt', expired: 'Expirée' };

type Dialog = 'staff' | 'credential' | 'renew' | null;
interface StaffForm {
  name: string;
  function: string;
  service: string;
  status: string;
  planned: boolean;
}

/** Personnel et habilitations. Une habilitation expirée bloque l'affectation au planning selon son effet (décidé par le serveur). */
@Component({
  selector: 'app-hr-personnel',
  imports: [IconComponent, ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <div class="page__head">
        <div><span class="page__eyebrow">{{ rows().length }} personne(s) · {{ alerts() }} avec une habilitation à surveiller</span><h1 class="page__title">Personnel et praticiens</h1></div>
        @if (canCreate()) { <button type="button" class="btn btn--primary" (click)="openStaff()"><mc-icon name="person_add" aria-hidden="true"></mc-icon>Ajouter une personne</button> }
      </div>
      <div class="hr-two">
        <section class="panel panel--flush" role="table" aria-label="Personnel">
          <div class="hr-row hr-row--staff hr-row--head" role="row"><span>Nom · fonction</span><span>Service</span><span>Statut</span><span>Habilitations</span></div>
          @for (p of rows(); track p.id) {
            <button type="button" class="hr-row hr-row--staff hr-row--pick" [class.hr-row--on]="selected()?.id === p.id" role="row" (click)="selectedId.set(p.id)">
              <span class="hr-cell"><strong>{{ p.name }}</strong><small class="adm-muted">{{ p.function }}</small></span>
              <span>{{ p.service }}</span>
              <span><span class="hr-status">{{ p.status }}</span></span>
              <span class="hr-state" [class]="'hr-state hr-state--' + p.credential_state"><mc-icon [name]="icon[p.credential_state]" aria-hidden="true"></mc-icon>{{ label[p.credential_state] }}</span>
            </button>
          } @empty { <p class="bl-empty adm-muted">Aucune personne enregistrée.</p> }
        </section>
        @if (selected(); as s) {
          <aside class="panel hr-side" aria-label="Habilitations">
            <h2 class="hr-side__name">{{ s.name }}</h2>
            <span class="adm-muted">{{ s.function }} · {{ s.service }} · {{ s.status }}</span>
            <strong class="hr-side__title">Habilitations</strong>
            @for (c of s.credentials; track c.id) {
              <div class="hr-cred">
                <span class="hr-cell"><span>{{ c.label }}</span>@if (c.blocks !== 'none') { <small class="adm-muted">Bloque : {{ blocks()[c.blocks] }}</small> }</span>
                <span class="hr-cred__until" [class]="'hr-cred__until hr-cred__until--' + c.state">{{ c.until }}</span>
                @if (canEdit() && c.valid_until) { <button type="button" class="btn btn--secondary hr-sm" (click)="openRenew(c)">Renouveler</button> }
              </div>
            } @empty { <p class="adm-muted">Aucune habilitation enregistrée.</p> }
            @if (canEdit()) { <button type="button" class="btn btn--secondary" (click)="openCredential()"><mc-icon name="add" aria-hidden="true"></mc-icon>Ajouter une habilitation</button> }
            <small class="adm-muted">Une habilitation expirée bloque l'affectation au planning de l'activité concernée.</small>
          </aside>
        }
      </div>
    </div>

    @if (dialog() === 'staff') {
      <app-confirm-modal title="Ajouter une personne" confirmLabel="Ajouter" [busy]="!staffValid() || busy()" (confirmed)="saveStaff()" (cancelled)="dialog.set(null)">
        <span class="bl-stack">
          <label class="adm-field"><span>Nom complet</span><input class="adm-input" [value]="staffForm().name" (input)="patchStaff('name', $any($event.target).value)" /></label>
          <label class="adm-field"><span>Fonction</span><input class="adm-input" placeholder="Infirmière, Pédiatre…" [value]="staffForm().function" (input)="patchStaff('function', $any($event.target).value)" /></label>
          <label class="adm-field"><span>Service</span><input class="adm-input" [value]="staffForm().service" (input)="patchStaff('service', $any($event.target).value)" /></label>
          <span class="hp-field"><span>Statut</span><span class="chips">@for (st of statuses(); track st) { <button type="button" class="chip chip--sm" [class.chip--on]="staffForm().status === st" (click)="patchStaff('status', st)">{{ st }}</button> }</span></span>
          <label class="hr-check"><input type="checkbox" [checked]="staffForm().planned" (change)="patchStaff('planned', $any($event.target).checked)" /> Apparaît au planning</label>
        </span>
      </app-confirm-modal>
    }
    @if (dialog() === 'credential') {
      <app-confirm-modal [title]="'Nouvelle habilitation · ' + selected()?.name" confirmLabel="Ajouter" [busy]="!credValid() || busy()" (confirmed)="saveCredential()" (cancelled)="dialog.set(null)">
        <span class="bl-stack">
          <label class="adm-field"><span>Libellé</span><input class="adm-input" placeholder="Transfusion, AFGSU…" list="hr-cred-types" [value]="credLabel()" (input)="credLabel.set($any($event.target).value)" /><datalist id="hr-cred-types">@for (t of options()?.credential_types; track t) { <option [value]="t"></option> }</datalist></label>
          <label class="adm-field"><span>Valable jusqu'au (vide = permanente)</span><input class="adm-input" type="date" [value]="credUntil()" (input)="credUntil.set($any($event.target).value)" /></label>
          <span class="hp-field"><span>Si elle expire, interdire</span><span class="chips">@for (b of blockKeys(); track b) { <button type="button" class="chip chip--sm" [class.chip--on]="credBlocks() === b" (click)="credBlocks.set(b)">{{ blocks()[b] }}</button> }</span></span>
        </span>
      </app-confirm-modal>
    }
    @if (dialog() === 'renew' && renewing(); as r) {
      <app-confirm-modal [title]="'Renouveler · ' + r.label" confirmLabel="Renouveler" [busy]="!credUntil() || busy()" (confirmed)="saveRenew()" (cancelled)="dialog.set(null)">
        <label class="adm-field"><span>Nouvelle échéance</span><input class="adm-input" type="date" [value]="credUntil()" (input)="credUntil.set($any($event.target).value)" /></label>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonnelComponent {
  private readonly api = inject(HrService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly icon = STATE_ICON;
  protected readonly label = STATE_LABEL;
  protected readonly rows = signal<StaffRow[]>([]);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly options = signal<HrOptions | null>(null);
  protected readonly dialog = signal<Dialog>(null);
  protected readonly busy = signal(false);
  protected readonly renewing = signal<Credential | null>(null);
  protected readonly staffForm = signal<StaffForm>({ name: '', function: '', service: '', status: '', planned: true });
  protected readonly credLabel = signal('');
  protected readonly credUntil = signal('');
  protected readonly credBlocks = signal<CredentialBlock>('none');

  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.RhCreer));
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.RhModifier));
  protected readonly statuses = computed(() => this.options()?.statuses ?? []);
  protected readonly blocks = computed(() => this.options()?.blocks ?? ({} as Record<CredentialBlock, string>));
  protected readonly blockKeys = computed(() => Object.keys(this.blocks()) as CredentialBlock[]);
  protected readonly selected = computed<StaffRow | null>(() => this.rows().find((r) => r.id === this.selectedId()) ?? this.rows().at(0) ?? null);
  protected readonly alerts = computed(() => this.rows().filter((r) => r.credential_state !== 'ok').length);
  protected readonly staffValid = computed(() => {
    const f = this.staffForm();
    return f.name.trim().length >= 3 && !!f.function.trim() && !!f.service.trim() && !!f.status;
  });
  protected readonly credValid = computed(() => this.credLabel().trim().length >= 3);

  constructor() {
    this.api.options().subscribe({ next: (o) => this.options.set(o), error: (e) => this.toast.error(errorText(e)) });
    this.api.staff().subscribe({ next: (r) => this.rows.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected openStaff(): void {
    this.staffForm.set({ name: '', function: '', service: '', status: this.statuses()[0] ?? '', planned: true });
    this.dialog.set('staff');
  }

  protected patchStaff<K extends keyof StaffForm>(key: K, value: StaffForm[K]): void {
    this.staffForm.update((f) => ({ ...f, [key]: value }));
  }

  protected openCredential(): void {
    this.credLabel.set('');
    this.credUntil.set('');
    this.credBlocks.set('none');
    this.dialog.set('credential');
  }

  protected openRenew(c: Credential): void {
    this.renewing.set(c);
    this.credUntil.set('');
    this.dialog.set('renew');
  }

  private done(rows: StaffRow[], message: string): void {
    this.busy.set(false);
    this.dialog.set(null);
    this.rows.set(rows);
    this.toast.success(message);
  }

  private fail(e: unknown): void {
    this.busy.set(false);
    this.toast.error(errorText(e));
  }

  protected saveStaff(): void {
    if (!this.staffValid() || this.busy()) return;
    this.busy.set(true);
    const f = this.staffForm();
    this.api.createStaff({ ...f, name: f.name.trim(), function: f.function.trim(), service: f.service.trim() }).subscribe({
      next: (rows) => {
        this.done(rows, `${f.name.trim()} ajouté(e) au personnel.`);
        this.selectedId.set(rows.find((r) => r.name === f.name.trim())?.id ?? null);
      },
      error: (e) => this.fail(e),
    });
  }

  protected saveCredential(): void {
    const s = this.selected();
    if (!s || !this.credValid() || this.busy()) return;
    this.busy.set(true);
    this.api.addCredential(s.id, this.credLabel().trim(), this.credUntil() || null, this.credBlocks()).subscribe({
      next: (rows) => this.done(rows, `Habilitation ajoutée pour ${s.name}.`),
      error: (e) => this.fail(e),
    });
  }

  protected saveRenew(): void {
    const c = this.renewing();
    if (!c || !this.credUntil() || this.busy()) return;
    this.busy.set(true);
    this.api.renewCredential(c.id, this.credUntil()).subscribe({
      next: (rows) => this.done(rows, `${c.label} renouvelée.`),
      error: (e) => this.fail(e),
    });
  }
}
