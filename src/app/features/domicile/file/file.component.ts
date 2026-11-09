import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { fcfa } from '../../caisse/data/cash.util';
import { STATUS_TONE, VisitFilter, VisitRow } from '../data/home.model';
import { HomeCareStore } from '../data/home.store';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** File des demandes de visite : filtre par statut, zone et forfait, soignant, action selon l'état. */
@Component({
  selector: 'app-home-file',
  imports: [PatientLinkDirective],
  templateUrl: './file.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeFileComponent {
  protected readonly store = inject(HomeCareStore);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly tone = STATUS_TONE;
  protected readonly canAssign = computed(() => this.auth.hasPermission(Permission.VisitesDomicileModifier));

  protected setFilter(f: VisitFilter): void {
    this.store.filter.set(f);
  }

  /** Libellé de l'action de la ligne ; vide quand l'utilisateur ne peut pas agir. */
  protected action(r: VisitRow): string {
    if (r.status === 'À valider') return 'Examiner';
    if (!this.canAssign()) return '';
    return r.status === 'Nouvelle' ? 'Affecter' : r.status === 'Affectée' ? 'Modifier' : '';
  }

  protected act(r: VisitRow): void {
    if (r.status === 'À valider') void this.router.navigate(['/domicile/hors-zone']);
    else this.store.assigning.set(r);
  }
}
