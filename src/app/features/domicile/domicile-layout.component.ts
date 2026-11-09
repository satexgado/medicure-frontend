import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AssignDrawerComponent } from './assign/assign-drawer.component';
import { HomeCareStore } from './data/home.store';

/** Cadre de la coordination domicile : charge la file une fois et porte le tiroir d'affectation au-dessus des écrans. */
@Component({
  selector: 'app-domicile-layout',
  imports: [RouterOutlet, AssignDrawerComponent],
  providers: [HomeCareStore],
  template: `
    <router-outlet />
    @if (store.assigning(); as row) {
      <app-assign-drawer [row]="row" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DomicileLayoutComponent {
  protected readonly store = inject(HomeCareStore);

  constructor() {
    this.store.load();
  }
}
