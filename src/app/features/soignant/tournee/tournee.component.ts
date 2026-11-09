import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { FieldVisit } from '../data/field.model';
import { FieldStore } from '../data/field.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Ma tournée : visites du jour dans l'ordre de passage ; la visite touchée devient la visite courante (appeler, itinéraire, arrivée). */
@Component({
  imports: [IconComponent],
  selector: 'app-tournee',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sg-stack">
      @if (store.failed()) {
        <div class="sg-card"><strong>Tournée indisponible</strong><span>Connectez-vous au réseau une première fois pour la charger.</span></div>
      }
      @if (store.loaded() && !store.downloadedAt() && !store.failed()) {
        <div class="sg-card sg-card--strong">
          <strong class="sg-h">Avant de partir</strong>
          <span>Téléchargez la tournée pour travailler sans réseau : dossiers, allergies, adresses.</span>
          <button type="button" class="sg-btn sg-btn--primary" [disabled]="!store.online()" (click)="store.download()"><mc-icon name="download" aria-hidden="true"></mc-icon>Télécharger la tournée</button>
        </div>
      }
      @if (store.downloadedAt(); as at) {
        <span class="sg-note"><mc-icon name="offline_pin" aria-hidden="true"></mc-icon>Tournée téléchargée à {{ at }} · {{ store.visits().length }} visite{{ store.visits().length > 1 ? 's' : '' }}</span>
      }

      @for (v of store.visits(); track v.id) {
        @let active = store.current() === v.id && v.status !== 'Réalisée';
        <article class="sg-visit" [class.sg-visit--on]="active" [class.sg-visit--done]="v.status === 'Réalisée'">
          <button type="button" class="sg-visit__head" [attr.aria-pressed]="store.current() === v.id" (click)="store.select(v.id)">
            <span class="sg-visit__n">{{ v.n }}{{ v.eta ? ' · VERS ' + v.eta : '' }}</span>
            <span class="sg-chip" [class]="'sg-chip sg-chip--' + tone(v)">{{ v.status }}</span>
            <strong class="sg-visit__name">{{ v.patient.name }}</strong>
            <span>{{ v.address }}</span>
            <span class="sg-muted">Repère : {{ v.landmark || '—' }} · {{ v.motif }}</span>
            @if (v.unsynced) { <span class="sg-unsynced"><mc-icon name="cloud_upload" aria-hidden="true"></mc-icon>Non synchronisé</span> }
          </button>
          @if (active) {
            <div class="sg-visit__act">
              <a class="sg-btn sg-btn--outline" [href]="'tel:' + phone(v)"><mc-icon name="call" aria-hidden="true"></mc-icon>Appeler</a>
              <button type="button" class="sg-btn sg-btn--outline" (click)="route(v)"><mc-icon name="directions" aria-hidden="true"></mc-icon>Itinéraire</button>
              <button type="button" class="sg-btn sg-btn--primary sg-btn--wide" [disabled]="busy()" (click)="open(v)">{{ v.status === 'Sur place' ? 'Reprendre la fiche' : 'Je suis arrivé(e)' }}</button>
            </div>
          }
        </article>
      } @empty {
        @if (store.loaded() && !store.failed()) {
          <div class="sg-card"><strong>Aucune visite affectée</strong><span>La coordination vous affecte les visites du jour.</span></div>
        }
      }
    </div>
  `,
})
export class TourneeComponent {
  protected readonly store = inject(FieldStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly busy = signal(false);

  protected tone(v: FieldVisit): string {
    return v.status === 'En route' ? 'info' : v.status === 'Sur place' ? 'primary' : v.status === 'Réalisée' ? 'success' : 'neutral';
  }

  protected phone(v: FieldVisit): string {
    return v.patient.phone.replace(/[^\d+]/g, '');
  }

  /** Partir : le départ est noté. Aucun fournisseur de carte n'est branché : le repère et l'adresse s'affichent. */
  protected async route(v: FieldVisit): Promise<void> {
    if (v.status === 'Affectée') await this.store.depart(v);
    this.toast.success(`${v.address} · repère « ${v.landmark || 'aucun'} ».`);
  }

  protected async open(v: FieldVisit): Promise<void> {
    this.busy.set(true);
    const ok = v.status === 'Sur place' || (await this.store.arrive(v));
    this.busy.set(false);
    if (ok) void this.router.navigate(['/soignant/fiche']);
  }
}
