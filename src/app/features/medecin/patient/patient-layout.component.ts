import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { formatDate } from '../../../core/utils/date.util';
import { sexLabel } from '../../patients/data/sexe.util';
import { PatientFileStore } from '../data/patient-file.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { DossierDrawerComponent } from '../consultation/dossier-drawer.component';
import { PatientViewsComponent } from '../../../shared/patient-views/patient-views.component';

/** Bandeau patient permanent (identité, couverture, allergies en rouge) au-dessus du dossier et de la consultation. */
@Component({
  selector: 'app-medecin-patient-layout',
  imports: [IconComponent, RouterOutlet, DossierDrawerComponent, PatientViewsComponent],
  templateUrl: './patient-layout.component.html',
  styleUrl: './patient-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientLayoutComponent {
  protected readonly store = inject(PatientFileStore);

  /** Identifiant du patient (paramètre de route `:code`). */
  readonly code = input.required<string>();

  protected readonly file = this.store.file;
  protected readonly initials = computed(() => {
    const name = this.file()?.patient.nom_complet ?? '';
    const [nom = '', prenom = ''] = name.split(' ');
    return `${nom.charAt(0)}${prenom.charAt(0)}`;
  });
  protected readonly identity = computed(() => {
    const p = this.file()?.patient;
    if (!p) return '';
    const born = p.date_naissance ? ` · né${p.sexe === 'F' ? 'e' : ''} le ${formatDate(p.date_naissance)}` : '';
    return `${p.age ?? '—'} ans · ${sexLabel(p.sexe)}${born}`;
  });
  protected readonly coverage = computed(() => {
    const c = this.file()?.patient.couverture;
    if (!c || c.type === 'Aucune') return 'Aucune';
    return `${c.organisme ?? c.type}${c.part !== null ? ' ' + c.part + ' %' : ''}`;
  });

  constructor() {
    effect(() => this.store.load(this.code()));
  }
}
