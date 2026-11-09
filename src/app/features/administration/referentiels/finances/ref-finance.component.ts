import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RefPage } from '../data/ref-page';
import { OrganismBody, RefFinance, RefOrganism, RefSupplier, RefTariff, TariffBody } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/**
 * Finances : organismes de couverture (taux, validité), fournisseurs (répertoire proposé aux dépenses) et tarifs (création, prix, activation).
 * Un code de tarif et un nom d’organisme déjà utilisé ne changent plus ; les factures émises gardent leur prix et leur taux.
 */
@Component({
  selector: 'app-ref-finance',
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <section class="panel panel--flush" aria-label="Organismes">
          <strong class="adm-rule__group">Organismes de couverture (mutuelles, assurances, conventions)</strong>
          @for (o of d.organisms; track o.id) {
            <div class="ref-row" [class.ref-off]="!o.active">
              <input class="adm-input" [attr.aria-label]="'Nom de ' + o.name" maxlength="120" [value]="o.name" [disabled]="!canEdit() || o.used" [title]="o.used ? 'Rattaché à des factures : le nom ne change plus.' : ''" (change)="editOrganism(o, { name: value($event) })" />
              <select class="adm-input ref-short" [attr.aria-label]="'Type de ' + o.name" [disabled]="!canEdit()" (change)="editOrganism(o, { type: value($event) })">
                @for (t of d.organism_types; track t) { <option [value]="t" [selected]="t === o.type">{{ t }}</option> }
              </select>
              <label class="ref-inline"><input type="number" class="adm-input ref-tiny" min="1" max="100" [attr.aria-label]="'Taux de ' + o.name" [value]="o.rate_percent" [disabled]="!canEdit()" (change)="editOrganism(o, { rate_percent: +value($event) })" /> %</label>
              <label class="ref-inline">jusqu’au <input type="date" class="adm-input ref-short" [attr.aria-label]="'Validité de ' + o.name" [value]="o.valid_until" [disabled]="!canEdit()" (change)="editOrganism(o, { valid_until: value($event) })" /></label>
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="act(api.setOrganismActive(o.id, !o.active), o.active ? 'Organisme désactivé.' : 'Organisme réactivé.')">{{ o.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input" placeholder="Nom de l’organisme" aria-label="Nom du nouvel organisme" maxlength="120" [value]="orgName()" (input)="orgName.set(value($event))" />
              <select class="adm-input ref-short" aria-label="Type du nouvel organisme" [value]="orgType()" (change)="orgType.set(value($event))">@for (t of d.organism_types; track t) { <option [value]="t">{{ t }}</option> }</select>
              <input type="number" class="adm-input ref-tiny" min="1" max="100" aria-label="Taux du nouvel organisme" [value]="orgRate()" (input)="orgRate.set(+value($event))" />
              <input type="date" class="adm-input ref-short" aria-label="Fin de validité du nouvel organisme" [value]="orgUntil()" (input)="orgUntil.set(value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!orgName().trim() || !orgUntil() || busy()" (click)="addOrganism(d)">Ajouter l’organisme</button>
            </div>
          }
        </section>

        <section class="panel panel--flush" aria-label="Fournisseurs">
          <strong class="adm-rule__group">Fournisseurs</strong>
          @for (s of d.suppliers; track s.id) {
            <div class="ref-row" [class.ref-off]="!s.active">
              <input class="adm-input" [attr.aria-label]="'Nom de ' + s.name" maxlength="120" [value]="s.name" [disabled]="!canEdit() || s.used" [title]="s.used ? 'Des dépenses sont saisies à ce nom : il ne change plus.' : ''" (change)="editSupplier(s, { name: value($event) })" />
              <input class="adm-input ref-short" placeholder="Téléphone" [attr.aria-label]="'Téléphone de ' + s.name" maxlength="30" [value]="s.phone ?? ''" [disabled]="!canEdit()" (change)="editSupplier(s, { phone: value($event) })" />
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="act(api.setSupplierActive(s.id, !s.active), s.active ? 'Fournisseur désactivé.' : 'Fournisseur réactivé.')">{{ s.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input" placeholder="Nom du fournisseur" aria-label="Nom du nouveau fournisseur" maxlength="120" [value]="supName()" (input)="supName.set(value($event))" />
              <input class="adm-input ref-short" placeholder="Téléphone" aria-label="Téléphone du nouveau fournisseur" maxlength="30" [value]="supPhone()" (input)="supPhone.set(value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!supName().trim() || busy()" (click)="addSupplier()">Ajouter le fournisseur</button>
            </div>
          }
        </section>

        <section class="panel panel--flush" aria-label="Tarifs">
          <strong class="adm-rule__group">Tarifs ({{ d.tariffs.length }})</strong>
          <div class="ref-row">
            <input class="adm-input" type="search" placeholder="Rechercher un tarif ou un code" aria-label="Rechercher un tarif" [value]="query()" (input)="query.set(value($event))" />
            <label class="ref-inline"><input type="checkbox" [checked]="showInactive()" (change)="showInactive.set(checked($event))" /> Afficher les désactivés</label>
          </div>
          @for (t of shown(); track t.id) {
            <div class="ref-row" [class.ref-off]="!t.active">
              <span class="ref-code" [title]="t.system ? 'Utilisé par l’application' : ''">{{ t.code }}</span>
              <span class="adm-muted ref-cat">{{ t.category }}</span>
              <input class="adm-input" [attr.aria-label]="'Libellé de ' + t.code" maxlength="120" [value]="t.label" [disabled]="!canEdit()" (change)="editTariff(t, { label: value($event) })" />
              <input class="adm-input ref-short" placeholder="Groupe" [attr.aria-label]="'Groupe de ' + t.code" maxlength="60" [value]="t.group ?? ''" [disabled]="!canEdit()" (change)="editTariff(t, { group: value($event) || null })" />
              <label class="ref-inline"><input type="number" class="adm-input ref-short" min="0" [attr.aria-label]="'Prix de ' + t.code" [value]="t.price" [disabled]="!canEdit()" (change)="editTariff(t, { price: +value($event) })" /> F</label>
              @if (t.category === 'Acte') { <label class="ref-inline" title="Proposé au soignant à domicile"><input type="checkbox" [checked]="t.field_billable" [disabled]="!canEdit()" (change)="editTariff(t, { field_billable: checked($event) })" /> À domicile</label> }
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" [disabled]="t.system && t.active" (click)="act(api.setTariffActive(t.id, !t.active), t.active ? 'Tarif désactivé.' : 'Tarif réactivé.')">{{ t.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          } @empty { <p class="bl-empty adm-muted">Aucun tarif.</p> }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input ref-short" placeholder="Code (ex. ACT-SUT)" aria-label="Code du nouveau tarif" maxlength="20" [value]="tCode()" (input)="tCode.set(value($event))" />
              <select class="adm-input ref-short" aria-label="Catégorie du nouveau tarif" [value]="tCategory()" (change)="tCategory.set(value($event))">@for (c of d.categories; track c) { <option [value]="c">{{ c }}</option> }</select>
              <input class="adm-input" placeholder="Libellé" aria-label="Libellé du nouveau tarif" maxlength="120" [value]="tLabel()" (input)="tLabel.set(value($event))" />
              <input type="number" class="adm-input ref-short" min="0" placeholder="Prix" aria-label="Prix du nouveau tarif" [value]="tPrice()" (input)="tPrice.set(+value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!tCode().trim() || !tLabel().trim() || busy()" (click)="addTariff(d)">Ajouter le tarif</button>
            </div>
          }
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefFinanceComponent extends RefPage<RefFinance> {
  protected readonly api = inject(ReferenceService);

  protected readonly orgName = signal('');
  protected readonly orgType = signal('Mutuelle');
  protected readonly orgRate = signal(70);
  protected readonly orgUntil = signal('');
  protected readonly supName = signal('');
  protected readonly supPhone = signal('');
  protected readonly tCode = signal('');
  protected readonly tCategory = signal('Acte');
  protected readonly tLabel = signal('');
  protected readonly tPrice = signal(0);
  protected readonly query = signal('');
  protected readonly showInactive = signal(false);
  protected readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();

    return (this.data()?.tariffs ?? []).filter((t) => (this.showInactive() || t.active) && (!q || t.label.toLowerCase().includes(q) || t.code.toLowerCase().includes(q)));
  });

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.finance();
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected editOrganism(o: RefOrganism, body: OrganismBody): void {
    this.act(this.api.updateOrganism(o.id, body), 'Organisme modifié (tracé).');
  }

  protected addOrganism(d: RefFinance): void {
    this.act(
      this.api.addOrganism({ name: this.orgName().trim(), type: this.orgType() || d.organism_types[0], rate_percent: this.orgRate(), valid_until: this.orgUntil() }),
      'Organisme créé (tracé).',
      () => this.orgName.set(''),
    );
  }

  protected editSupplier(s: RefSupplier, body: Partial<{ name: string; phone: string | null }>): void {
    this.act(this.api.updateSupplier(s.id, body), 'Fournisseur modifié (tracé).');
  }

  protected addSupplier(): void {
    this.act(this.api.addSupplier(this.supName().trim(), this.supPhone().trim() || null), 'Fournisseur créé (tracé).', () => { this.supName.set(''); this.supPhone.set(''); });
  }

  protected editTariff(t: RefTariff, body: TariffBody): void {
    this.act(this.api.updateTariff(t.id, body), 'Tarif modifié (tracé). Les factures émises gardent leur prix.');
  }

  protected addTariff(d: RefFinance): void {
    this.act(
      this.api.addTariff({ code: this.tCode().trim(), label: this.tLabel().trim(), category: this.tCategory() || d.categories[0], price: this.tPrice() }),
      'Tarif créé (tracé).',
      () => { this.tCode.set(''); this.tLabel.set(''); this.tPrice.set(0); },
    );
  }
}
