import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalProfile, Relative } from '../data/portal.model';
import { parseFrenchDate } from '../data/portal-date.util';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Profil et proches : coordonnées en lecture, ajout d'un enfant (lien confirmé au guichet), déconnexion. */
@Component({
  selector: 'app-portail-profil',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (profile(); as p) {
      <div class="pt-stack">
        <section class="pt-card pt-list">
          <div><span>Nom</span><strong>{{ p.nom_complet }}</strong></div>
          <div><span>Téléphone</span><strong>{{ p.phone }}</strong></div>
          <div><span>E-mail</span><strong>{{ p.email ?? 'non renseigné' }}</strong></div>
          <div><span>Quartier</span><strong>{{ p.quartier ?? 'non renseigné' }}</strong></div>
          <div><span>Identité</span><strong>{{ p.identity_verified ? 'Vérifiée' : 'À vérifier au guichet' }}</strong></div>
        </section>

        <a class="pt-btn pt-btn--secondary" routerLink="/portail/appareils"><mc-icon name="devices" aria-hidden="true"></mc-icon>Mes appareils enregistrés</a>

        <h2 class="pt-title">Mes proches</h2>
        @for (r of p.relatives; track r.id) {
          <article class="pt-person">
            <span class="pt-avatar">{{ initials(r.name) }}</span>
            <span><strong>{{ r.name }}</strong><small>{{ sub(r) }}</small></span>
          </article>
        }

        @if (adding()) {
          <form class="pt-card pt-form" (submit)="$event.preventDefault(); add()">
            <label class="pt-field"><span>Prénom de l'enfant</span><input class="pt-input" [value]="prenom()" (input)="prenom.set($any($event.target).value)" /></label>
            <label class="pt-field"><span>Date de naissance</span><input class="pt-input" inputmode="numeric" placeholder="JJ/MM/AAAA" [value]="dob()" (input)="dob.set($any($event.target).value)" /></label>
            <div class="pt-grid3" role="group" aria-label="Lien">
              @for (r of relations(); track r) { <button type="button" class="pt-choice" [class.pt-choice--on]="relation() === r" [attr.aria-pressed]="relation() === r" (click)="relation.set(r)">{{ r }}</button> }
            </div>
            <div class="pt-card__actions">
              <button type="button" class="pt-btn pt-btn--grey" (click)="adding.set(false)">Annuler</button>
              <button type="submit" class="pt-btn pt-btn--primary" [disabled]="!ready() || busy()">Ajouter</button>
            </div>
          </form>
        } @else {
          <button type="button" class="pt-btn pt-btn--dashed" (click)="adding.set(true)"><mc-icon name="person_add" aria-hidden="true"></mc-icon>Ajouter un enfant</button>
        }
        <button type="button" class="pt-btn pt-btn--ghost" (click)="portal.logout()"><mc-icon name="logout" aria-hidden="true"></mc-icon>Se déconnecter</button>
      </div>
    }
  `,
})
export class PortailProfilComponent {
  protected readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);

  protected readonly relations = signal<string[]>([]);   // parentés servies par le serveur
  protected readonly profile = signal<PortalProfile | null>(null);
  protected readonly adding = signal(false);
  protected readonly prenom = signal('');
  protected readonly dob = signal('');
  protected readonly relation = signal('');
  protected readonly busy = signal(false);
  protected readonly ready = computed(() => this.prenom().trim().length >= 2 && parseFrenchDate(this.dob()) !== '');

  constructor() {
    this.portal.profile().subscribe((p) => this.profile.set(p));
    this.portal.options().subscribe((o) => {
      this.relations.set(o.relations);
      if (!this.relation()) this.relation.set(o.relations[0] ?? '');
    });
  }

  protected initials(name: string): string {
    return name.split(' ').map((x) => x[0]).join('').slice(0, 2);
  }

  protected sub(r: Relative): string {
    return `${r.relation}${r.age !== null ? ` · ${r.age} an${r.age > 1 ? 's' : ''}` : ''}${r.confirmed ? '' : ' · à confirmer au guichet'}`;
  }

  protected add(): void {
    if (!this.ready() || this.busy()) return;
    this.busy.set(true);
    this.portal.addRelative({ prenom: this.prenom().trim(), date_naissance: parseFrenchDate(this.dob()), relation: this.relation() }).subscribe({
      next: (p) => {
        this.busy.set(false);
        this.profile.set(p);
        this.adding.set(false);
        this.prenom.set('');
        this.dob.set('');
        this.toast.success('Enfant ajouté. Le lien sera confirmé au guichet.');
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
