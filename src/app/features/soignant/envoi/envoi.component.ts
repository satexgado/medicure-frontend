import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FieldStore } from '../data/field.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** File d'envoi : ce qui attend le réseau, et les saisies que le serveur a refusées (jamais perdues en silence). */
@Component({
  imports: [IconComponent],
  selector: 'app-envoi',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sg-stack">
      <span>{{ intro() }}</span>
      @for (q of store.pending(); track q.uuid) {
        <div class="sg-queue">
          <mc-icon name="cloud_upload" class="sg-queue__icon sg-queue__icon--wait" aria-hidden="true"></mc-icon>
          <span class="sg-queue__txt"><strong>{{ q.label }}</strong><small>{{ q.queuedAt.slice(11, 16) }}</small></span>
          <span class="sg-queue__state sg-queue__state--wait">En attente</span>
        </div>
      }
      @for (q of store.failures(); track q.uuid) {
        <div class="sg-queue sg-queue--fail">
          <mc-icon name="error" class="sg-queue__icon sg-queue__icon--fail" aria-hidden="true"></mc-icon>
          <span class="sg-queue__txt"><strong>{{ q.label }}</strong><small>{{ q.error }}</small></span>
          <span class="sg-queue__state sg-queue__state--fail">Refusé</span>
        </div>
      }
      @if (!store.pending().length && !store.failures().length) { <div class="sg-empty">Tout est synchronisé.</div> }
      @if (store.failures().length) {
        <button type="button" class="sg-btn sg-btn--outline" (click)="store.dismissFailures()">J'ai pris connaissance des refus</button>
      }
    </div>
  `,
})
export class EnvoiComponent {
  protected readonly store = inject(FieldStore);

  protected intro(): string {
    if (!this.store.online()) return 'Ces éléments sont enregistrés sur le téléphone et partiront automatiquement au retour du réseau.';
    return this.store.syncing() ? 'Envoi en cours…' : 'Saisies en attente et refusées de la journée.';
  }
}
