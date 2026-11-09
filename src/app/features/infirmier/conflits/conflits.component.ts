import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SyncConflictView } from '../data/nursing.model';
import { NursingStore } from '../data/nursing.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Conflit de synchronisation : la saisie de la tablette et la version du serveur côte à côte, une seule est retenue, l'autre reste consignée. */
@Component({
  selector: 'app-conflits',
  imports: [IconComponent, RouterLink],
  templateUrl: './conflits.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConflitsComponent {
  protected readonly store = inject(NursingStore);
  protected readonly busy = signal(false);

  constructor() {
    void this.store.loadConflicts();
  }

  protected async keep(conflict: SyncConflictView, keep: 'local' | 'server'): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    await this.store.resolve(conflict, keep);
    this.busy.set(false);
  }
}
