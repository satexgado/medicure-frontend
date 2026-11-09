import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { FamilyMember, PortalFamily } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const RIGHTS: { key: 'appointments' | 'results' | 'bills'; label: string; icon: string }[] = [
  { key: 'appointments', label: 'Rendez-vous', icon: 'event' },
  { key: 'results', label: 'Résultats', icon: 'lab_profile' },
  { key: 'bills', label: 'Factures', icon: 'receipt_long' },
];

/** Mes proches : enfants (lien confirmé au guichet) et accompagnants invités avec des droits par domaine ; jamais de droit « résultats » pour un accompagnant. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-proches',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      @for (m of members(); track m.kind + m.id) {
        <section class="pt-card" [attr.aria-label]="m.name">
          <div class="pt-person"><span class="pt-avatar">{{ initials(m.name) }}</span><span class="pt-row__txt"><strong>{{ m.name }}</strong><span class="pt-muted">{{ m.relation }}</span></span>
            <span class="pt-badge" [class]="'pt-badge pt-badge--' + (m.status === 'Actif' ? 'success' : 'warning')">{{ m.status }}</span></div>
          <div class="pt-rights">
            @for (r of rights; track r.key) { <span class="pt-right" [class.pt-right--off]="!m.rights[r.key]"><mc-icon [name]="m.rights[r.key] ? r.icon : 'block'" aria-hidden="true"></mc-icon>{{ r.label }}</span> }
          </div>
          <span class="pt-muted">{{ m.rule }}</span>
          @if (m.kind === 'companion') { <button type="button" class="pt-btn pt-btn--ghost" (click)="remove(m)">Retirer cet accès</button> }
        </section>
      }

      @if (!form()) {
        <button type="button" class="pt-btn pt-btn--dashed" (click)="form.set(true)"><mc-icon name="person_add" aria-hidden="true"></mc-icon>Donner accès à un accompagnant</button>
      } @else {
        <section class="pt-card" aria-label="Inviter un accompagnant">
          <label class="pt-field"><span>Nom et prénom</span><input class="pt-input" [value]="name()" (input)="name.set($any($event.target).value)" /></label>
          <label class="pt-field"><span>Lien (ex. Frère, Voisine)</span><input class="pt-input" [value]="relation()" (input)="relation.set($any($event.target).value)" /></label>
          <label class="pt-field"><span>Téléphone</span><input class="pt-input" inputmode="tel" [value]="phone()" (input)="phone.set($any($event.target).value)" /></label>
          <div class="pt-grid2" role="group" aria-label="Droits de l'accompagnant">
            <button type="button" class="pt-choice" [class.pt-choice--on]="appointments()" [attr.aria-pressed]="appointments()" (click)="appointments.set(!appointments())">Rendez-vous</button>
            <button type="button" class="pt-choice" [class.pt-choice--on]="bills()" [attr.aria-pressed]="bills()" (click)="bills.set(!bills())">Factures</button>
          </div>
          <div class="pt-grid2"><button type="button" class="pt-btn pt-btn--ghost" (click)="form.set(false)">Annuler</button>
            <button type="button" class="pt-btn pt-btn--primary" [disabled]="!valid() || busy()" (click)="invite()">Inviter</button></div>
        </section>
      }
      <p class="pt-muted">Un accès pour un enfant est confirmé au guichet avec le carnet de santé ou l'acte de naissance. Vous pouvez retirer un accès à tout moment.</p>
    </div>
  `,
})
export class PortailProchesComponent {
  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);

  protected readonly rights = RIGHTS;
  protected readonly family = signal<PortalFamily | null>(null);
  protected readonly form = signal(false);
  protected readonly name = signal('');
  protected readonly relation = signal('');
  protected readonly phone = signal('');
  protected readonly appointments = signal(true);
  protected readonly bills = signal(true);
  protected readonly busy = signal(false);
  protected readonly valid = computed(() => this.name().trim().length >= 2 && this.relation().trim().length >= 2);
  protected readonly members = computed(() => [
    ...(this.family()?.children ?? []).map((m) => ({ ...m, kind: 'child' as const })),
    ...(this.family()?.companions ?? []).map((m) => ({ ...m, kind: 'companion' as const })),
  ]);

  constructor() {
    this.portal.family().subscribe({ next: (f) => this.family.set(f), error: () => this.family.set({ children: [], companions: [] }) });
  }

  protected initials(name: string): string {
    return name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  }

  protected invite(): void {
    if (!this.valid() || this.busy()) return;
    this.busy.set(true);
    this.portal.invite({ name: this.name().trim(), relation: this.relation().trim(), phone: this.phone().trim(), appointments: this.appointments(), bills: this.bills() }).subscribe({
      next: (f) => {
        this.busy.set(false);
        this.family.set(f);
        this.form.set(false);
        this.name.set('');
        this.relation.set('');
        this.phone.set('');
        this.toast.success('Invitation créée. À confirmer au guichet.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected remove(m: FamilyMember): void {
    this.portal.removeCompanion(m.id).subscribe({ next: (f) => { this.family.set(f); this.toast.success('Accès retiré.'); }, error: (e) => this.toast.error(errorText(e)) });
  }
}
