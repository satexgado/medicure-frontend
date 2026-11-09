import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RefPage } from '../data/ref-page';
import { PractitionerBody, RefPractitioner, RefStaff, RefStaffMember } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';

/**
 * Praticiens et fiches du personnel. Un praticien n’est jamais supprimé : il se désactive, sauf s’il lui reste du travail ouvert (rendez-vous à venir, consultation en cours,
 * intervention à venir, séjour en cours). Les horaires et les absences se règlent dans Paramétrage et Ressources humaines.
 */
@Component({
  selector: 'app-ref-staff',
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <section class="panel panel--flush" aria-label="Praticiens">
          <strong class="adm-rule__group">Praticiens ({{ d.practitioners.length }})</strong>
          @for (p of d.practitioners; track p.id) {
            <div class="ref-lab" [class.ref-off]="!p.active">
              <input class="adm-input" [attr.aria-label]="'Nom de ' + p.short_name" maxlength="80" [value]="p.name" [disabled]="!canEdit()" (change)="patch(p, { name: value($event) })" />
              <input class="adm-input ref-short" [attr.aria-label]="'Nom court de ' + p.short_name" maxlength="40" [value]="p.short_name" [disabled]="!canEdit()" (change)="patch(p, { short_name: value($event) })" />
              <select class="adm-input ref-short" [attr.aria-label]="'Spécialité de ' + p.short_name" [disabled]="!canEdit()" (change)="patch(p, { specialty: value($event) })">
                @for (s of specialtiesFor(d, p); track s) { <option [value]="s" [selected]="s === p.specialty">{{ s }}</option> }
              </select>
              <input class="adm-input ref-short" placeholder="Salle" [attr.aria-label]="'Salle de ' + p.short_name" maxlength="40" [value]="p.room ?? ''" [disabled]="!canEdit()" (change)="patch(p, { room: value($event) })" />
              <select class="adm-input ref-tiny" [attr.aria-label]="'Créneau de ' + p.short_name" [disabled]="!canEdit()" (change)="patch(p, { slot_minutes: +value($event) })">
                @for (m of d.slot_choices; track m) { <option [value]="m" [selected]="m === p.slot_minutes">{{ m }} min</option> }
              </select>
              <select class="adm-input ref-short" [attr.aria-label]="'Compte de ' + p.short_name" [disabled]="!canEdit()" (change)="patch(p, { user_id: +value($event) || null })">
                <option value="0" [selected]="!p.user_id">— aucun compte —</option>
                @for (u of d.users; track u.id) { <option [value]="u.id" [selected]="u.id === p.user_id" [disabled]="!!u.practitioner_id && u.id !== p.user_id">{{ u.name }} ({{ u.login }})</option> }
              </select>
              <label class="ref-inline"><input type="checkbox" [checked]="p.consults" [disabled]="!canEdit()" (change)="patch(p, { consults: checked($event) })" /> Consulte</label>
              @if (canValidate()) {
                <button type="button" class="btn btn--outline btn--sm" [title]="openText(p)" (click)="act(api.setPractitionerActive(p.id, !p.active), p.active ? 'Praticien désactivé.' : 'Praticien réactivé.')">{{ p.active ? 'Désactiver' : 'Réactiver' }}</button>
              }
            </div>
          }
          @if (canCreate()) {
            <div class="ref-add ref-pad">
              <input class="adm-input" placeholder="Nom (ex. Dr Fatoumata Diallo)" aria-label="Nom du nouveau praticien" maxlength="80" [value]="name()" (input)="name.set(value($event))" />
              <input class="adm-input ref-short" placeholder="Nom court (Dr Diallo)" aria-label="Nom court du nouveau praticien" maxlength="40" [value]="shortName()" (input)="shortName.set(value($event))" />
              <select class="adm-input ref-short" aria-label="Spécialité du nouveau praticien" [value]="specialty()" (change)="specialty.set(value($event))">
                <option value="">Spécialité…</option>@for (s of d.specialties; track s) { <option [value]="s">{{ s }}</option> }
              </select>
              <button type="button" class="btn btn--primary btn--sm" [disabled]="!name().trim() || !shortName().trim() || !specialty() || busy()" (click)="addDoctor()">Ajouter le praticien</button>
            </div>
          }
        </section>

        <section class="panel panel--flush" aria-label="Fiches du personnel">
          <strong class="adm-rule__group">Fiches du personnel ({{ d.staff.length }})</strong>
          @for (s of d.staff; track s.id) {
            <div class="ref-row" [class.ref-off]="!s.active">
              <strong class="ref-name">{{ s.name }}</strong>
              <input class="adm-input" [attr.aria-label]="'Fonction de ' + s.name" maxlength="80" [value]="s.function" [disabled]="!canEdit()" (change)="editStaff(s, { function: value($event) })" />
              <input class="adm-input ref-short" [attr.aria-label]="'Service de ' + s.name" maxlength="80" [value]="s.service" [disabled]="!canEdit()" (change)="editStaff(s, { service: value($event) })" />
              <select class="adm-input ref-short" [attr.aria-label]="'Statut de ' + s.name" [disabled]="!canEdit()" (change)="editStaff(s, { status: value($event) })">
                @for (st of d.statuses; track st) { <option [value]="st" [selected]="st === s.status">{{ st }}</option> }
              </select>
              <span class="adm-muted">{{ s.upcoming_shifts }} jour(s) planifié(s)</span>
              @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="act(api.setStaffMemberActive(s.id, !s.active), s.active ? 'Fiche désactivée.' : 'Fiche réactivée.')">{{ s.active ? 'Désactiver' : 'Réactiver' }}</button> }
            </div>
          }
          <p class="adm-muted ref-pad">Une nouvelle fiche s’ajoute dans Ressources humaines → Personnel.</p>
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefStaffComponent extends RefPage<RefStaff> {
  protected readonly api = inject(ReferenceService);
  protected readonly name = signal('');
  protected readonly shortName = signal('');
  protected readonly specialty = signal('');

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.staff();
  }

  protected checked(event: Event): boolean {
    return (event.target as HTMLInputElement).checked;
  }

  /** Spécialités proposées : celles de la liste, plus celle que le praticien porte déjà (même si elle a quitté la liste). */
  protected specialtiesFor(d: RefStaff, p: RefPractitioner): string[] {
    return d.specialties.includes(p.specialty) ? d.specialties : [p.specialty, ...d.specialties];
  }

  protected openText(p: RefPractitioner): string {
    const o = p.open;

    return `${o.appointments} rendez-vous à venir · ${o.consultations} consultation(s) en cours · ${o.surgeries} intervention(s) à venir · ${o.stays} séjour(s) en cours`;
  }

  protected patch(p: RefPractitioner, body: PractitionerBody): void {
    this.act(this.api.updatePractitioner(p.id, body), 'Praticien modifié (tracé).');
  }

  protected addDoctor(): void {
    this.act(this.api.addPractitioner({ name: this.name().trim(), short_name: this.shortName().trim(), specialty: this.specialty() }), 'Praticien créé (tracé).', () => { this.name.set(''); this.shortName.set(''); });
  }

  protected editStaff(s: RefStaffMember, body: Partial<{ function: string; service: string; status: string }>): void {
    this.act(this.api.updateStaffMember(s.id, body), 'Fiche modifiée (tracé).');
  }
}
