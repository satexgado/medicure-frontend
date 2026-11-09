import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ConfirmModalComponent } from '../../../../shared/ui/confirm-modal/confirm-modal.component';
import { RefPage } from '../data/ref-page';
import { DrugPatch, RefDrug, RefPharmacy, RefStore } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/**
 * Pharmacie : magasins de stock (ajouter, renommer, désactiver) et catalogue des produits (prix, seuil, catégorie, famille, activation).
 * La famille d’un produit sert à repérer les allergies : sur un produit déjà prescrit, la changer demande une confirmation.
 */
@Component({
  selector: 'app-ref-pharmacy',
  imports: [ConfirmModalComponent],
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <section class="panel panel--flush" aria-label="Magasins">
          <strong class="adm-rule__group">Magasins de stock</strong>
          @for (s of d.locations; track s.id) {
            <div class="ref-row" [class.ref-off]="!s.active">
              <span class="ref-code">{{ s.code }}</span>
              <input class="adm-input" [attr.aria-label]="'Nom du magasin ' + s.code" maxlength="60" [value]="s.name" [disabled]="!canEdit()" (change)="renameStore(s, value($event))" />
              <span class="adm-muted">{{ s.stock }} unité(s) en stock</span>
              @if (s.is_system) { <span class="status status--info" title="Lu par l’application : se renomme, ne se désactive pas">Système</span> }
              <span class="status" [class]="'status status--' + (s.active ? 'success' : 'offline')">{{ s.active ? 'Actif' : 'Désactivé' }}</span>
              @if (canValidate() && !s.is_system) {
                <button type="button" class="btn btn--outline btn--sm" (click)="toggleStore(s)">{{ s.active ? 'Désactiver' : 'Réactiver' }}</button>
                @if (!s.used) { <button type="button" class="btn btn--ghost btn--sm" (click)="askDelete.set(s)">Supprimer</button> }
              }
            </div>
          }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input ref-short" placeholder="Code (ex. matern)" aria-label="Code du nouveau magasin" maxlength="20" [value]="storeCode()" (input)="storeCode.set(value($event))" />
              <input class="adm-input" placeholder="Nom du magasin" aria-label="Nom du nouveau magasin" maxlength="60" [value]="storeName()" (input)="storeName.set(value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!storeCode().trim() || !storeName().trim() || busy()" (click)="addStore()">Ajouter le magasin</button>
            </div>
          }
        </section>

        <section class="panel panel--flush" aria-label="Produits">
          <strong class="adm-rule__group">Catalogue des produits ({{ d.drugs.length }})</strong>
          <div class="ref-row">
            <input class="adm-input" type="search" placeholder="Rechercher un produit" aria-label="Rechercher un produit" [value]="query()" (input)="query.set(value($event))" />
            <label class="ref-inline"><input type="checkbox" [checked]="showInactive()" (change)="showInactive.set(checked($event))" /> Afficher les désactivés</label>
          </div>
          @for (p of shown(); track p.id) {
            <div class="ref-row" [class.ref-off]="!p.active">
              <strong class="ref-name">{{ p.name }} <small class="adm-muted">{{ p.dose }}</small></strong>
              <select class="adm-input" [attr.aria-label]="'Catégorie de ' + p.name" [disabled]="!canEdit()" (change)="patch(p, { category: value($event) })">
                @for (c of d.categories; track c) { <option [value]="c" [selected]="c === p.category">{{ c }}</option> }
              </select>
              <select class="adm-input" [attr.aria-label]="'Famille de ' + p.name" [disabled]="!canEdit()" (change)="changeFamily(p, value($event))">
                <option value="" [selected]="!p.family">— aucune famille —</option>
                @for (f of d.families; track f) { <option [value]="f" [selected]="f === p.family">{{ f }}</option> }
              </select>
              <label class="ref-inline">Seuil <input type="number" class="adm-input ref-tiny" min="0" [attr.aria-label]="'Seuil de ' + p.name" [value]="p.threshold" [disabled]="!canEdit()" (change)="patch(p, { threshold: +value($event) })" /></label>
              <label class="ref-inline">Prix <input type="number" class="adm-input ref-short" min="0" [attr.aria-label]="'Prix de ' + p.name" [value]="p.unit_price" [disabled]="!canEdit()" (change)="patch(p, { unit_price: +value($event) })" /> F</label>
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="toggleDrug(p)">{{ p.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          } @empty { <p class="bl-empty adm-muted">Aucun produit.</p> }
        </section>

        @if (canCreate()) {
          <section class="panel" aria-label="Nouveau produit">
            <strong>Ajouter un produit</strong>
            <div class="ref-add">
              <input class="adm-input" placeholder="Nom (ex. Ceftazidime)" aria-label="Nom du nouveau produit" maxlength="120" [value]="newName()" (input)="newName.set(value($event))" />
              <input class="adm-input ref-short" placeholder="Dosage" aria-label="Dosage" maxlength="40" [value]="newDose()" (input)="newDose.set(value($event))" />
              <select class="adm-input ref-short" aria-label="Forme" [value]="newForm()" (change)="newForm.set(value($event))">
                <option value="">Forme…</option>@for (f of d.forms; track f) { <option [value]="f">{{ f }}</option> }
              </select>
              <select class="adm-input ref-short" aria-label="Catégorie" [value]="newCategory()" (change)="newCategory.set(value($event))">
                <option value="">Catégorie…</option>@for (c of d.categories; track c) { <option [value]="c">{{ c }}</option> }
              </select>
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!newName().trim() || !newForm() || !newCategory() || busy()" (click)="addDrug()">Ajouter le produit</button>
            </div>
          </section>
        }
      </div>
    }
    @if (askDelete(); as s) {
      <app-confirm-modal [title]="'Supprimer le magasin ' + s.name" confirmLabel="Supprimer" [busy]="busy()" (confirmed)="removeStore(s)" (cancelled)="askDelete.set(null)">
        <span>Ce magasin n’a jamais servi. La suppression est définitive.</span>
      </app-confirm-modal>
    }
    @if (confirmFamily(); as c) {
      <app-confirm-modal [title]="'Changer la famille de ' + c.drug.name" confirmLabel="Confirmer le changement" [busy]="busy()" (confirmed)="applyFamily(c)" (cancelled)="confirmFamily.set(null)">
        <span>Ce produit a déjà été prescrit. La famille sert à repérer les allergies des patients : une erreur peut masquer une alerte. Confirmez-vous le passage à « {{ c.family || 'aucune famille' }} » ?</span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefPharmacyComponent extends RefPage<RefPharmacy> {
  private readonly api = inject(ReferenceService);

  protected readonly storeCode = signal('');
  protected readonly storeName = signal('');
  protected readonly newName = signal('');
  protected readonly newDose = signal('');
  protected readonly newForm = signal('');
  protected readonly newCategory = signal('');
  protected readonly query = signal('');
  protected readonly showInactive = signal(false);
  protected readonly askDelete = signal<RefStore | null>(null);
  protected readonly confirmFamily = signal<{ drug: RefDrug; family: string } | null>(null);
  protected readonly shown = computed(() => {
    const q = this.query().trim().toLowerCase();

    return (this.data()?.drugs ?? []).filter((p) => (this.showInactive() || p.active) && (!q || p.name.toLowerCase().includes(q)));
  });

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.pharmacy();
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  protected addStore(): void {
    this.act(this.api.addStore(this.storeCode().trim(), this.storeName().trim()), 'Magasin créé (tracé).', () => { this.storeCode.set(''); this.storeName.set(''); });
  }

  protected renameStore(s: RefStore, name: string): void {
    if (name.trim() && name.trim() !== s.name) this.act(this.api.renameStore(s.id, name.trim()), 'Magasin renommé (tracé).');
  }

  protected toggleStore(s: RefStore): void {
    this.act(this.api.setStoreActive(s.id, !s.active), s.active ? 'Magasin désactivé : il sort des listes.' : 'Magasin réactivé.');
  }

  protected removeStore(s: RefStore): void {
    this.act(this.api.deleteStore(s.id), 'Magasin supprimé (tracé).', () => this.askDelete.set(null));
  }

  protected patch(p: RefDrug, patch: DrugPatch): void {
    this.act(this.api.updateDrug(p.id, patch), 'Produit modifié (tracé).');
  }

  /** Un produit déjà prescrit ne change de famille qu'après confirmation (l'alerte allergie en dépend). */
  protected changeFamily(p: RefDrug, family: string): void {
    if ((family || null) === p.family) return;
    if (p.used) this.confirmFamily.set({ drug: p, family });
    else this.patch(p, { family: family || null });
  }

  protected applyFamily(c: { drug: RefDrug; family: string }): void {
    this.act(this.api.updateDrug(c.drug.id, { family: c.family || null, confirm_family_change: true }), 'Famille modifiée (tracé).', () => this.confirmFamily.set(null));
  }

  protected toggleDrug(p: RefDrug): void {
    this.act(this.api.setDrugActive(p.id, !p.active), p.active ? 'Produit désactivé : il n’est plus proposé.' : 'Produit réactivé.');
  }

  protected addDrug(): void {
    this.act(
      this.api.addDrug({ name: this.newName().trim(), dose: this.newDose().trim(), forme: this.newForm(), category: this.newCategory() }),
      'Produit ajouté (tracé).',
      () => { this.newName.set(''); this.newDose.set(''); },
    );
  }
}
