import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ConfirmModalComponent } from '../../../../shared/ui/confirm-modal/confirm-modal.component';
import { RefPage } from '../data/ref-page';
import { RefBed, RefHospital, RefRoom } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/** Services, chambres et lits : ajouter, renommer, désactiver. Le serveur refuse ce qui casserait l'historique (lit occupé, code déjà utilisé…). */
@Component({
  selector: 'app-ref-hospital',
  imports: [ConfirmModalComponent],
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <p class="adm-muted">Une chambre est un regroupement de lits portant le même nom. Un lit occupé ou réservé ne se déplace ni ne se désactive ; un lit qui a déjà servi garde son code et ne se supprime plus (on le désactive).</p>

        <section class="panel panel--flush" aria-label="Services">
          <strong class="adm-rule__group">Services d’hospitalisation</strong>
          @for (s of d.services; track s.id) {
            <div class="ref-row">
              <span class="ref-code">{{ s.code }}</span>
              <input class="adm-input" [attr.aria-label]="'Nom du service ' + s.code" [value]="s.label" [disabled]="!canEdit()" (change)="rename(s.id, value($event))" />
              <span class="adm-muted">{{ s.beds }} lit(s)</span>
              <span class="status" [class]="'status status--' + (s.active ? 'success' : 'offline')">{{ s.active ? 'Actif' : 'Désactivé' }}</span>
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="toggleService(s.id, !s.active)">{{ s.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input ref-short" placeholder="Code (ex. ped)" aria-label="Code du nouveau service" maxlength="8" [value]="newCode()" (input)="newCode.set(value($event))" />
              <input class="adm-input" placeholder="Nom du service" aria-label="Nom du nouveau service" maxlength="60" [value]="newLabel()" (input)="newLabel.set(value($event))" />
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!newCode().trim() || !newLabel().trim() || busy()" (click)="addService()">Ajouter le service</button>
            </div>
          }
        </section>

        @if (canCreate()) {
          <section class="panel" aria-label="Nouvelle chambre">
            <strong>Ajouter une chambre</strong>
            <div class="ref-add">
              <select class="adm-input ref-short" aria-label="Service" [value]="roomService()" (change)="roomService.set(value($event))">
                @for (s of activeServices(); track s.id) { <option [value]="s.code">{{ s.label }}</option> }
              </select>
              <input class="adm-input" placeholder="Nom (ex. Chambre 106)" aria-label="Nom de la chambre" maxlength="40" [value]="roomName()" (input)="roomName.set(value($event))" />
              <input class="adm-input ref-short" type="number" min="1" max="12" aria-label="Nombre de lits" [value]="roomCount()" (input)="roomCount.set(+value($event))" />
              <input class="adm-input ref-short" placeholder="Préfixe (auto)" aria-label="Préfixe des codes de lit" maxlength="9" [value]="roomPrefix()" (input)="roomPrefix.set(value($event))" />
              <select class="adm-input ref-short" aria-label="Numérotation" [value]="roomNumbering()" (change)="roomNumbering.set(value($event) === 'numbers' ? 'numbers' : 'letters')">
                <option value="letters">A, B, C…</option><option value="numbers">1, 2, 3…</option>
              </select>
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!roomName().trim() || roomCount() < 1 || busy()" (click)="addRoom()">Créer la chambre</button>
            </div>
          </section>
        }

        @for (s of d.services; track s.id) {
          @if (s.active) {
            <section class="panel panel--flush" [attr.aria-label]="s.label">
              <strong class="adm-rule__group">{{ s.label }}</strong>
              @for (r of roomsOf(d, s.code); track r.room) {
                <div class="ref-room">
                  <div class="ref-row">
                    <input class="adm-input" [attr.aria-label]="'Nom de la chambre ' + r.room" [value]="r.room" [disabled]="!canEdit()" (change)="renameRoom(s.code, r.room, value($event))" />
                    @if (canCreate()) {
                      <input class="adm-input ref-short" placeholder="Nouveau lit" [attr.aria-label]="'Code du nouveau lit de ' + r.room" maxlength="12" [value]="bedDraft()[r.room] ?? ''" (input)="draft(r.room, value($event))" />
                      <button type="button" class="btn btn--outline btn--sm" [disabled]="!(bedDraft()[r.room] ?? '').trim() || busy()" (click)="addBed(s.code, r.room)">Ajouter un lit</button>
                    }
                  </div>
                  @for (b of r.beds; track b.id) {
                    <div class="ref-row ref-row--bed" [class.ref-off]="!b.active">
                      @if (b.used || !canEdit()) { <strong class="ref-code" [title]="b.used ? 'Le code ne change plus : ce lit a déjà servi.' : ''">{{ b.code }}</strong> }
                      @else { <input class="adm-input ref-short" [attr.aria-label]="'Code du lit ' + b.code" maxlength="12" [value]="b.code" (change)="editBed(b, { code: value($event) })" /> }
                      <select class="adm-input" [attr.aria-label]="'Type du lit ' + b.code" [disabled]="!canEdit()" [value]="b.bed_type" (change)="editBed(b, { bed_type: value($event) })">
                        @for (t of types(d); track t[0]) { <option [value]="t[0]" [selected]="t[0] === b.bed_type">{{ t[1] }}</option> }
                      </select>
                      <span class="adm-muted">{{ b.busy ? 'Occupé ou réservé' : b.status }}</span>
                      <span class="status" [class]="'status status--' + (b.active ? 'success' : 'offline')">{{ b.active ? 'Actif' : 'Désactivé' }}</span>
                      @if (canValidate()) {
                        <button type="button" class="btn btn--outline btn--sm" [disabled]="b.busy && b.active" (click)="toggleBed(b)">{{ b.active ? 'Désactiver' : 'Réactiver' }}</button>
                        @if (!b.used && !b.busy) { <button type="button" class="btn btn--ghost btn--sm" (click)="askDelete.set(b)">Supprimer</button> }
                      }
                    </div>
                  }
                </div>
              } @empty { <p class="bl-empty adm-muted">Aucune chambre dans ce service.</p> }
            </section>
          }
        }
      </div>
    }
    @if (askDelete(); as b) {
      <app-confirm-modal [title]="'Supprimer le lit ' + b.code" confirmLabel="Supprimer" [busy]="busy()" (confirmed)="remove(b)" (cancelled)="askDelete.set(null)">
        <span>Ce lit n’a jamais servi. La suppression est définitive.</span>
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefHospitalComponent extends RefPage<RefHospital> {
  private readonly api = inject(ReferenceService);

  protected readonly newCode = signal('');
  protected readonly newLabel = signal('');
  protected readonly roomService = signal('');
  protected readonly roomName = signal('');
  protected readonly roomCount = signal(2);
  protected readonly roomPrefix = signal('');
  protected readonly roomNumbering = signal<'letters' | 'numbers'>('letters');
  protected readonly bedDraft = signal<Record<string, string | undefined>>({});
  protected readonly askDelete = signal<RefBed | null>(null);
  protected readonly activeServices = computed(() => this.data()?.services.filter((s) => s.active) ?? []);

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.hospital();
  }

  protected roomsOf(d: RefHospital, service: string): RefRoom[] {
    return d.rooms.filter((r) => r.service === service);
  }

  protected types(d: RefHospital): [string, string][] {
    return Object.entries(d.bed_types);
  }

  protected draft(room: string, text: string): void {
    this.bedDraft.update((m) => ({ ...m, [room]: text }));
  }

  protected addService(): void {
    this.act(this.api.addService(this.newCode().trim(), this.newLabel().trim()), 'Service créé (tracé).', () => { this.newCode.set(''); this.newLabel.set(''); });
  }

  protected rename(id: number, label: string): void {
    this.act(this.api.renameService(id, label), 'Service renommé (tracé).');
  }

  protected toggleService(id: number, active: boolean): void {
    this.act(this.api.setServiceActive(id, active), active ? 'Service réactivé.' : 'Service désactivé.');
  }

  protected addRoom(): void {
    const service = this.roomService() || this.activeServices()[0]?.code || '';
    this.act(
      this.api.addRoom({ service, room: this.roomName().trim(), count: this.roomCount(), prefix: this.roomPrefix().trim() || undefined, numbering: this.roomNumbering() }),
      'Chambre créée avec ses lits (tracé).',
      () => { this.roomName.set(''); this.roomPrefix.set(''); },
    );
  }

  protected renameRoom(service: string, from: string, to: string): void {
    if (to.trim() && to.trim() !== from) this.act(this.api.renameRoom(service, from, to.trim()), 'Chambre renommée (tracé).');
  }

  protected addBed(service: string, room: string): void {
    this.act(this.api.addBed(service, room, (this.bedDraft()[room] ?? '').trim()), 'Lit ajouté (tracé).', () => this.draft(room, ''));
  }

  protected editBed(bed: RefBed, patch: Partial<{ code: string; bed_type: string }>): void {
    this.act(this.api.updateBed(bed.id, patch), 'Lit modifié (tracé).');
  }

  protected toggleBed(bed: RefBed): void {
    this.act(this.api.setBedActive(bed.id, !bed.active), bed.active ? 'Lit désactivé : il sort du plan.' : 'Lit réactivé.');
  }

  protected remove(bed: RefBed): void {
    this.act(this.api.deleteBed(bed.id), 'Lit supprimé (tracé).', () => this.askDelete.set(null));
  }
}
