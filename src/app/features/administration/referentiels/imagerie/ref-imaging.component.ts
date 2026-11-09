import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ConfirmModalComponent } from '../../../../shared/ui/confirm-modal/confirm-modal.component';
import { RefPage } from '../data/ref-page';
import { DevicePatch, RefDevice, RefImaging } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/**
 * Appareils d’imagerie : l’examen impose l’appareil par le GROUPE de son tarif (Radiographie, Échographie…). Un groupe n’appartient qu’à un appareil.
 * « Équipé » décoché = l’appareil n’existe pas sur place : rien ne s’y programme (orientation externe).
 */
@Component({
  selector: 'app-ref-imaging',
  imports: [ConfirmModalComponent],
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <p class="adm-muted">Les groupes viennent des tarifs de la catégorie « Imagerie » (Administration → Paramétrage → Tarifs). Le code d’un appareil ne change jamais.</p>
        @for (v of d.devices; track v.id) {
          <section class="panel ref-card" [class.ref-off]="!v.active" [attr.aria-label]="v.name">
            <div class="ref-row ref-row--flush">
              <span class="ref-code">{{ v.code }}</span>
              <input class="adm-input" [attr.aria-label]="'Nom de ' + v.code" maxlength="60" [value]="v.name" [disabled]="!canEdit()" (change)="patch(v, { name: value($event) })" />
              <input class="adm-input ref-short" placeholder="Salle" [attr.aria-label]="'Salle de ' + v.name" maxlength="40" [value]="v.room ?? ''" [disabled]="!canEdit()" (change)="patch(v, { room: value($event) })" />
              <label class="ref-inline"><input type="number" class="adm-input ref-tiny" min="5" max="120" step="5" [attr.aria-label]="'Créneau de ' + v.name" [value]="v.slot_minutes" [disabled]="!canEdit()" (change)="patch(v, { slot_minutes: +value($event) })" /> min</label>
              <label class="ref-inline"><input type="checkbox" [checked]="v.equipped" [disabled]="!canEdit()" (change)="patch(v, { equipped: checked($event) })" /> Équipé</label>
              <span class="status" [class]="'status status--' + (v.active ? 'success' : 'offline')">{{ v.active ? 'Actif' : 'Désactivé' }}</span>
            </div>
            <div class="ref-row ref-row--flush">
              <span class="adm-muted">Examens (groupes de tarifs) :</span>
              @for (g of groupsFor(d, v); track g) {
                <button type="button" class="chip chip--sm" [class.chip--on]="v.groups.includes(g)" [attr.aria-pressed]="v.groups.includes(g)" [disabled]="!canEdit()" (click)="toggleGroup(v, g)">{{ g }}</button>
              } @empty { <span class="adm-muted">Aucun groupe d’examens pour l’instant.</span> }
            </div>
            <label class="adm-field"><span>Préparation proposée au patient</span>
              <input class="adm-input" maxlength="300" [value]="v.preparation" [disabled]="!canEdit()" (change)="patch(v, { preparation: value($event) })" /></label>
            <div class="ref-row ref-row--flush">
              <span class="adm-muted">{{ v.pending }} examen(s) à faire ou programmé(s)</span>
              @if (canValidate()) {
                <button type="button" class="btn btn--outline btn--sm" (click)="toggle(v)">{{ v.active ? 'Désactiver' : 'Réactiver' }}</button>
                @if (!v.used) { <button type="button" class="btn btn--ghost btn--sm" (click)="askDelete.set(v)">Supprimer</button> }
              }
            </div>
          </section>
        }
        @if (canCreate()) {
          <section class="panel" aria-label="Nouvel appareil">
            <strong>Ajouter un appareil</strong>
            <div class="ref-add">
              <input class="adm-input ref-short" placeholder="Code (ex. mam)" aria-label="Code du nouvel appareil" maxlength="8" [value]="code()" (input)="code.set(value($event))" />
              <input class="adm-input" placeholder="Nom (ex. Mammographe)" aria-label="Nom du nouvel appareil" maxlength="60" [value]="name()" (input)="name.set(value($event))" />
              <input class="adm-input ref-short" placeholder="Salle" aria-label="Salle du nouvel appareil" maxlength="40" [value]="room()" (input)="room.set(value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!code().trim() || !name().trim() || busy()" (click)="add()">Ajouter l’appareil</button>
            </div>
          </section>
        }
      </div>
    }
    @if (askDelete(); as v) {
      <app-confirm-modal [title]="'Supprimer ' + v.name" confirmLabel="Supprimer" [busy]="busy()" (confirmed)="remove(v)" (cancelled)="askDelete.set(null)">
        <span>Cet appareil n’a jamais servi. La suppression est définitive.</span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefImagingComponent extends RefPage<RefImaging> {
  private readonly api = inject(ReferenceService);
  protected readonly code = signal('');
  protected readonly name = signal('');
  protected readonly room = signal('');
  protected readonly askDelete = signal<RefDevice | null>(null);

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.imaging();
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  /** Groupes proposés à un appareil : ceux des tarifs, plus ceux qu’il a déjà. */
  protected groupsFor(d: RefImaging, v: RefDevice): string[] {
    return [...new Set([...d.groups, ...v.groups])];
  }

  protected toggleGroup(v: RefDevice, group: string): void {
    const groups = v.groups.includes(group) ? v.groups.filter((g) => g !== group) : [...v.groups, group];
    this.patch(v, { groups });
  }

  protected patch(v: RefDevice, patch: DevicePatch): void {
    this.act(this.api.updateDevice(v.id, patch), 'Appareil modifié (tracé).');
  }

  protected toggle(v: RefDevice): void {
    this.act(this.api.setDeviceActive(v.id, !v.active), v.active ? 'Appareil désactivé.' : 'Appareil réactivé.');
  }

  protected add(): void {
    this.act(this.api.addDevice({ code: this.code().trim(), name: this.name().trim(), room: this.room().trim() || null }), 'Appareil créé (tracé).', () => { this.code.set(''); this.name.set(''); this.room.set(''); });
  }

  protected remove(v: RefDevice): void {
    this.act(this.api.deleteDevice(v.id), 'Appareil supprimé (tracé).', () => this.askDelete.set(null));
  }
}
