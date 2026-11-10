import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { LabGroup } from '../../data/medical.model';
import { MedicalService } from '../../data/medical.service';
import { ConsultationStore } from '../consultation.store';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';
import { MissingRightComponent } from '../../../../shared/ui/missing-right/missing-right.component';

/** « 7 500 FCFA » : séparateur de milliers à l'espace, comme dans toutes les maquettes. */
export function fcfa(n: number): string {
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
}

/** Onglet « Analyses » : sélection par famille, total, urgence ; la demande est visible du laboratoire dès sa création. */
@Component({
  imports: [IconComponent, MissingRightComponent],
  selector: 'app-lab-tab',
  templateUrl: './lab-tab.component.html',
  styleUrl: './lab-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabTabComponent {
  protected readonly store = inject(ConsultationStore);
  protected readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly groups = signal<LabGroup[]>([]);
  /** Le catalogue est refusé (403) : on le dit au lieu d'afficher un catalogue vide. */
  protected readonly forbidden = signal(false);
  protected readonly canEdit = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.LaboratoireCreer));

  protected readonly selected = computed(() => {
    const codes = this.store.selectedTests();
    return this.groups().flatMap((g) => g.items).filter((i) => codes.includes(i.code));
  });
  protected readonly total = computed(() => this.selected().reduce((sum, i) => sum + i.price, 0));
  protected readonly requestInfo = computed(() => {
    const lab = this.store.data()?.lab;
    return lab?.code ? `${lab.code} · ${lab.status}` : null;
  });

  constructor() {
    inject(MedicalService).labTests().subscribe({ next: (g) => this.groups.set(g), error: (e: { status?: number }) => this.forbidden.set(e.status === 403) });
  }

  protected isSelected(code: string): boolean {
    return this.store.selectedTests().includes(code);
  }
}
