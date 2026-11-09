import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Section {
  path: string;
  label: string;
  icon: string;
}

const SECTIONS: Section[] = [
  { path: 'hospitalisation', label: 'Services, chambres et lits', icon: 'bed' },
  { path: 'bloc', label: 'Salles du bloc opératoire', icon: 'surgical' },
  { path: 'imagerie', label: 'Appareils d’imagerie', icon: 'radiology' },
  { path: 'pharmacie', label: 'Pharmacie : magasins et produits', icon: 'medication' },
  { path: 'finances', label: 'Organismes, fournisseurs, tarifs', icon: 'payments' },
  { path: 'laboratoire', label: 'Laboratoire : examens', icon: 'science' },
  { path: 'personnel', label: 'Praticiens et personnel', icon: 'badge' },
  { path: 'listes', label: 'Listes de choix', icon: 'format_list_bulleted' },
];

/** Coque de l'écran Référentiels : menu des sections à gauche, page de la section à droite. */
@Component({
  selector: 'app-referentiels',
  imports: [IconComponent, RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">Administration</span><h1 class="page__title">Référentiels</h1></div></div>
      <div class="ref-layout">
        <nav class="ref-nav" aria-label="Sections des référentiels">
          @for (s of sections; track s.path) {
            <a class="ref-nav__link" [routerLink]="s.path" routerLinkActive="ref-nav__link--on"><mc-icon [name]="s.icon" aria-hidden="true"></mc-icon>{{ s.label }}</a>
          }
        </nav>
        <div class="ref-body"><router-outlet /></div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReferentielsComponent {
  protected readonly sections = SECTIONS;
}
