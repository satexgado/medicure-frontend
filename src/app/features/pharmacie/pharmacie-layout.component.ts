import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SectionTabsComponent } from '../../shared/ui/section-tabs/section-tabs.component';

/** Cadre de la pharmacie : les six écrans voisins en onglets, dans l'ordre du travail (délivrer, surveiller, approvisionner). */
@Component({
  selector: 'app-pharmacie-layout',
  imports: [RouterOutlet, SectionTabsComponent],
  template: `
    <mc-section-tabs [paths]="tabs" label="Pharmacie" />
    <router-outlet />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PharmacieLayoutComponent {
  protected readonly tabs = [
    '/pharmacie/dispensation', '/pharmacie/tableau-de-bord', '/pharmacie/catalogue',
    '/pharmacie/entrees', '/pharmacie/stock', '/pharmacie/commandes',
  ];
}
