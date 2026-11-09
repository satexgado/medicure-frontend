import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ConfirmModalComponent } from '../../../../shared/ui/confirm-modal/confirm-modal.component';
import { RefPage } from '../data/ref-page';
import { RefRoomTheatre, RefTheatre } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/** Salles du bloc opératoire : ajouter, renommer, désactiver. Une salle avec des interventions à venir ne se désactive pas ; une salle qui a servi ne se supprime pas. */
@Component({
  selector: 'app-ref-theatre',
  imports: [ConfirmModalComponent],
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <p class="adm-muted">Les salles actives sont les colonnes du planning du bloc. Les chirurgiens et anesthésistes se choisissent par spécialité (liste « Spécialités » des listes de choix).</p>
        <section class="panel panel--flush" aria-label="Salles du bloc">
          <strong class="adm-rule__group">Salles du bloc opératoire</strong>
          @for (r of d.rooms; track r.id) {
            <div class="ref-row" [class.ref-off]="!r.active">
              <input class="adm-input" [attr.aria-label]="'Nom de la salle ' + r.name" maxlength="40" [value]="r.name" [disabled]="!canEdit()" (change)="rename(r, value($event))" />
              <span class="adm-muted">{{ r.open }} intervention(s) à venir ou en cours</span>
              <span class="status" [class]="'status status--' + (r.active ? 'success' : 'offline')">{{ r.active ? 'Active' : 'Désactivée' }}</span>
              @if (canValidate()) {
                <button type="button" class="btn btn--outline btn--sm" (click)="toggle(r)">{{ r.active ? 'Désactiver' : 'Réactiver' }}</button>
                @if (!r.used) { <button type="button" class="btn btn--ghost btn--sm" (click)="askDelete.set(r)">Supprimer</button> }
              }
            </div>
          } @empty { <p class="bl-empty adm-muted">Aucune salle.</p> }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input" placeholder="Nom de la nouvelle salle (ex. Salle 3)" aria-label="Nom de la nouvelle salle" maxlength="40" [value]="name()" (input)="name.set(value($event))" (keydown.enter)="add()" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!name().trim() || busy()" (click)="add()">Ajouter la salle</button>
            </div>
          }
        </section>
      </div>
    }
    @if (askDelete(); as r) {
      <app-confirm-modal [title]="'Supprimer la salle ' + r.name" confirmLabel="Supprimer" [busy]="busy()" (confirmed)="remove(r)" (cancelled)="askDelete.set(null)">
        <span>Cette salle n’a jamais servi. La suppression est définitive.</span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefTheatreComponent extends RefPage<RefTheatre> {
  private readonly api = inject(ReferenceService);
  protected readonly name = signal('');
  protected readonly askDelete = signal<RefRoomTheatre | null>(null);

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.theatre();
  }

  protected add(): void {
    if (!this.name().trim()) return;
    this.act(this.api.addTheatreRoom(this.name().trim()), 'Salle créée (tracé).', () => this.name.set(''));
  }

  protected rename(r: RefRoomTheatre, name: string): void {
    if (name.trim() && name.trim() !== r.name) this.act(this.api.renameTheatreRoom(r.id, name.trim()), 'Salle renommée (tracé).');
  }

  protected toggle(r: RefRoomTheatre): void {
    this.act(this.api.setTheatreRoomActive(r.id, !r.active), r.active ? 'Salle désactivée : elle sort du planning.' : 'Salle réactivée.');
  }

  protected remove(r: RefRoomTheatre): void {
    this.act(this.api.deleteTheatreRoom(r.id), 'Salle supprimée (tracé).', () => this.askDelete.set(null));
  }
}
