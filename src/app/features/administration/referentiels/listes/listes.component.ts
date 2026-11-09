import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ChoicesService } from '../../../../core/services/choices.service';
import { ToastService } from '../../../../core/services/toast.service';
import { errorText } from '../../../../core/utils/http-error.util';
import { ReferenceListRow } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

/** Listes de choix et textes d'identité : chaque liste s'édite puis s'enregistre d'un coup (tracé) ; « Rétablir » revient à la valeur de départ. */
@Component({
  imports: [IconComponent],
  selector: 'app-ref-listes',
  template: `
    <div class="bl-stack">
      <p class="adm-muted">Ces listes étaient fixées dans des fichiers. Un libellé marqué d’un cadenas est utilisé par l’application : on peut en ajouter, pas le retirer. Les rendez-vous et dossiers existants gardent le libellé qu’ils ont déjà.</p>
      @for (g of groups(); track g) {
        <section class="panel panel--flush" [attr.aria-label]="g">
          <strong class="adm-rule__group">{{ g }}</strong>
          @for (r of rows(); track r.key) {
            @if (r.group === g) {
              <div class="ref-list">
                <div class="ref-list__head"><span class="adm-rule__label">{{ r.label }}@if (r.edited) { <small class="adm-muted"> · modifiée</small> }</span>
                  @if (r.edited && canEdit()) { <button type="button" class="btn btn--ghost btn--sm" (click)="reset(r)">Rétablir</button> }</div>
                @if (r.kind === 'map') {
                  @for (e of draftMap(r); track e[0]) {
                    <div class="ref-add">
                      <strong class="ref-name">{{ e[0] }}</strong>
                      <select class="adm-input ref-short" [attr.aria-label]="'Nature de ' + e[0]" [disabled]="!canEdit() || isKept(r, e[0])" (change)="setNature(r, e[0], $any($event.target).value)">
                        @for (o of natureOptions(r); track o[0]) { <option [value]="o[0]" [selected]="o[0] === e[1]">{{ o[1] }}</option> }
                      </select>
                      @if (isKept(r, e[0])) { <mc-icon name="lock" aria-label="Utilisé par l’application" title="Utilisé par l’application"></mc-icon> }
                      @else if (canEdit()) { <button type="button" class="ref-x" [attr.aria-label]="'Retirer ' + e[0]" (click)="remove(r, e[0])">×</button> }
                    </div>
                  }
                  @if (canEdit()) {
                    <div class="ref-add">
                      <input class="adm-input" placeholder="Nouveau libellé" [attr.aria-label]="'Ajouter à ' + r.label" [maxLength]="r.len" [value]="added()[r.key] ?? ''" (input)="typing(r, $any($event.target).value)" />
                      <select class="adm-input ref-short" [attr.aria-label]="'Nature du nouveau libellé de ' + r.label" (change)="newNature.set($any($event.target).value)">
                        @for (o of natureOptions(r); track o[0]) { <option [value]="o[0]">{{ o[1] }}</option> }
                      </select>
                      <button type="button" class="btn btn--outline btn--sm" [disabled]="!(added()[r.key] ?? '').trim()" (click)="addMap(r)">Ajouter</button>
                      <button type="button" class="btn btn--primary btn--sm" [disabled]="!dirty(r) || busy()" (click)="saveMap(r)">Enregistrer</button>
                    </div>
                  }
                } @else if (r.kind === 'text') {
                  <input class="adm-input" [attr.aria-label]="r.label" [value]="r.value" [maxLength]="r.len" [disabled]="!canEdit()" (change)="saveText(r, $any($event.target).value)" />
                } @else {
                  <div class="adm-tags">
                    @for (item of draft(r); track item) {
                      <span class="adm-tag">{{ item }}
                        @if (isKept(r, item)) { <mc-icon name="lock" aria-label="Utilisé par l’application" title="Utilisé par l’application"></mc-icon> }
                        @else if (canEdit()) { <button type="button" class="ref-x" [attr.aria-label]="'Retirer ' + item" (click)="remove(r, item)">×</button> }
                      </span>
                    }
                  </div>
                  @if (canEdit()) {
                    <div class="ref-add">
                      <input class="adm-input" placeholder="Ajouter un libellé" [attr.aria-label]="'Ajouter à ' + r.label" [maxLength]="r.len" [value]="added()[r.key] ?? ''" (input)="typing(r, $any($event.target).value)" (keydown.enter)="add(r)" />
                      <button type="button" class="btn btn--outline btn--sm" [disabled]="!(added()[r.key] ?? '').trim()" (click)="add(r)">Ajouter</button>
                      <button type="button" class="btn btn--primary btn--sm" [disabled]="!dirty(r) || busy()" (click)="save(r)">Enregistrer</button>
                    </div>
                  }
                }
              </div>
            }
          }
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListesComponent {
  private readonly api = inject(ReferenceService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly choices = inject(ChoicesService);

  protected readonly rows = signal<ReferenceListRow[]>([]);
  protected readonly drafts = signal<Record<string, string[]>>({});
  protected readonly added = signal<Record<string, string | undefined>>({});
  protected readonly busy = signal(false);
  /** Brouillons des tables libellé → nature, et nature choisie pour la prochaine ligne ajoutée. */
  protected readonly mapDrafts = signal<Record<string, Record<string, string>>>({});
  protected readonly newNature = signal('');
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.ReferentielsModifier));
  protected readonly groups = computed(() => [...new Set(this.rows().map((r) => r.group))]);

  constructor() {
    this.load();
  }

  private load(): void {
    this.api.lists().subscribe({ next: (rows) => this.apply(rows), error: (e) => this.toast.error(errorText(e)) });
  }

  private apply(rows: ReferenceListRow[]): void {
    this.rows.set(rows);
    this.drafts.set({});
    this.mapDrafts.set({});
    this.added.set({});
  }

  protected draft(r: ReferenceListRow): string[] {
    return this.drafts()[r.key] ?? (r.value as string[]);
  }

  protected draftMap(r: ReferenceListRow): [string, string][] {
    return Object.entries(this.mapDrafts()[r.key] ?? (r.value as Record<string, string>));
  }

  protected natureOptions(r: ReferenceListRow): [string, string][] {
    return Object.entries(r.options ?? {});
  }

  private mapOf(r: ReferenceListRow): Record<string, string> {
    return this.mapDrafts()[r.key] ?? { ...(r.value as Record<string, string>) };
  }

  protected setNature(r: ReferenceListRow, label: string, nature: string): void {
    this.mapDrafts.update((d) => ({ ...d, [r.key]: { ...this.mapOf(r), [label]: nature } }));
  }

  protected addMap(r: ReferenceListRow): void {
    const label = (this.added()[r.key] ?? '').trim().replace(/\s+/g, ' ');
    if (!label) return;
    if (Object.keys(this.mapOf(r)).some((k) => k.toLowerCase() === label.toLowerCase())) {
      this.toast.error(`« ${label} » est déjà dans la liste.`);
      return;
    }
    this.mapDrafts.update((d) => ({ ...d, [r.key]: { ...this.mapOf(r), [label]: this.newNature() || Object.keys(r.options ?? {})[0] } }));
    this.typing(r, '');
  }

  protected saveMap(r: ReferenceListRow): void {
    this.send(this.api.setList(r.key, this.mapOf(r)), 'Liste enregistrée (tracée). Elle s’applique tout de suite.');
  }

  protected dirty(r: ReferenceListRow): boolean {
    if (r.kind === 'map') return !!this.mapDrafts()[r.key] && JSON.stringify(this.mapDrafts()[r.key]) !== JSON.stringify(r.value);
    const d = this.drafts()[r.key];
    const v = r.value as string[];

    return !!d && (d.length !== v.length || d.some((x, i) => x !== v[i]));
  }

  protected isKept(r: ReferenceListRow, item: string): boolean {
    return !!r.keep?.includes(item);
  }

  protected typing(r: ReferenceListRow, text: string): void {
    this.added.update((a) => ({ ...a, [r.key]: text }));
  }

  protected add(r: ReferenceListRow): void {
    const label = (this.added()[r.key] ?? '').trim().replace(/\s+/g, ' ');
    if (!label) return;
    if (this.draft(r).some((x) => x.toLowerCase() === label.toLowerCase())) {
      this.toast.error(`« ${label} » est déjà dans la liste.`);
      return;
    }
    this.drafts.update((d) => ({ ...d, [r.key]: [...this.draft(r), label] }));
    this.typing(r, '');
  }

  protected remove(r: ReferenceListRow, item: string): void {
    if (r.kind === 'map') {
      const { [item]: _gone, ...rest } = this.mapOf(r);
      this.mapDrafts.update((d) => ({ ...d, [r.key]: rest }));
      return;
    }
    this.drafts.update((d) => ({ ...d, [r.key]: this.draft(r).filter((x) => x !== item) }));
  }

  protected save(r: ReferenceListRow): void {
    this.send(this.api.setList(r.key, this.draft(r)), 'Liste enregistrée (tracée). Elle s’applique tout de suite.');
  }

  protected saveText(r: ReferenceListRow, text: string): void {
    this.send(this.api.setList(r.key, text), 'Texte enregistré (tracé).');
  }

  protected reset(r: ReferenceListRow): void {
    this.send(this.api.resetList(r.key), 'Valeur de départ rétablie.');
  }

  private send(call: ReturnType<ReferenceService['lists']>, message: string): void {
    this.busy.set(true);
    call.subscribe({
      next: (rows) => { this.busy.set(false); this.apply(rows); this.choices.refresh(); this.toast.success(message); },
      error: (e) => { this.busy.set(false); this.toast.error(errorText(e)); this.load(); },
    });
  }
}
