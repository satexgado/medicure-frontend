import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { NursingStore } from '../data/nursing.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Cadre de l'espace Infirmier : conflits de synchronisation à vérifier et journal des saisies refusées, au-dessus de l'écran courant. */
@Component({
  selector: 'app-infirmier-layout',
  imports: [IconComponent, RouterOutlet, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inf">
      @if (store.conflicts().length) {
        <a class="notice notice--warning inf-notice" routerLink="conflits" role="status">
          <mc-icon name="merge_type" aria-hidden="true"></mc-icon>
          <strong>{{ store.conflicts().length }} conflit{{ store.conflicts().length > 1 ? 's' : '' }} de synchronisation à vérifier</strong>
          <span class="inf-notice__go">Vérifier</span>
        </a>
      }
      @if (store.failures().length) {
        <div class="notice notice--danger inf-notice" role="alert">
          <mc-icon name="error" aria-hidden="true"></mc-icon>
          <div class="inf-notice__body">
            <strong>{{ store.failures().length }} saisie{{ store.failures().length > 1 ? 's' : '' }} refusée{{ store.failures().length > 1 ? 's' : '' }} à la synchronisation</strong>
            @for (f of store.failures(); track f.uuid) {
              <span>{{ f.label }} : {{ f.error }}</span>
            }
          </div>
          <button type="button" class="btn btn--ghost" (click)="store.dismissFailures()">J'ai compris</button>
        </div>
      }
      <router-outlet />
    </div>
  `,
})
export class InfirmierLayoutComponent {
  protected readonly store = inject(NursingStore);

  constructor() {
    void this.store.loadConflicts();
  }
}
