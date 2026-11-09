import { Injectable, computed, inject } from '@angular/core';
import { NAV_GROUPS, NAV_ITEMS, NavBadge, NavItem, actPermissions } from '../../core/navigation/nav.config';
import { buildSections, principalItems, splitDaily } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { CashService } from '../../features/caisse/data/cash.service';
import { HomeCareService } from '../../features/domicile/data/home.service';
import { LabService } from '../../features/laboratoire/data/lab.service';
import { NursingStore } from '../../features/infirmier/data/nursing.store';
import { MedicalService } from '../../features/medecin/data/medical.service';
import { PatientsService } from '../../features/patients/data/patients.service';
import { PharmacyService } from '../../features/pharmacie/data/pharmacy.service';
import { AgendaService } from '../../features/secretariat/data/agenda.service';
import { SidebarState } from './sidebar-state.service';

/**
 * Modèle du menu : SEULE définition de ce qu'une personne voit, de son « quotidien » (là où elle peut agir), de « Principal » et des
 * « Autres écrans ». Lu par la barre latérale et la page d'accueil ; le saut rapide (Ctrl K) liste `visible` en entier.
 * Visibilité et quotidien suivent les permissions (jamais un nom de rôle) ; seule la fiche praticien est une donnée du compte.
 */
@Injectable({ providedIn: 'root' })
export class NavModel {
  private readonly auth = inject(AuthService);
  private readonly state = inject(SidebarState);
  private readonly patients = inject(PatientsService);
  private readonly agenda = inject(AgendaService);
  private readonly medical = inject(MedicalService);
  private readonly nursing = inject(NursingStore);
  private readonly lab = inject(LabService);
  private readonly cash = inject(CashService);
  private readonly home = inject(HomeCareService);
  private readonly pharmacy = inject(PharmacyService);

  /** Tout ce que la personne peut ouvrir. */
  readonly visible = computed<NavItem[]>(() =>
    NAV_ITEMS.filter((item) => this.auth.hasAnyPermission(item.permissions) && (!item.practitioner || this.auth.user()?.is_practitioner === true)),
  );
  private readonly split = computed(() => splitDaily(this.visible(), (item) => this.auth.hasAnyPermission(actPermissions(item))));
  /** Les écrans où la personne peut agir. */
  readonly daily = computed(() => this.split().daily);
  /** Les écrans visibles mais où elle ne peut pas agir (section « Autres écrans »). */
  readonly others = computed(() => this.split().others);
  readonly top = computed(() => this.visible().filter((i) => i.group === 'top'));
  readonly principal = computed(() => principalItems(this.daily(), this.state.pins(), this.visible()));
  readonly sections = computed(() => buildSections(NAV_GROUPS, this.daily(), this.principal(), this.others()));

  /** Compteur de la pastille d'une entrée (0 = pas de pastille). */
  badge(item: NavItem): number {
    return item.badge ? this.count(item.badge) : 0;
  }

  private count(badge: NavBadge): number {
    switch (badge) {
      case 'duplicates': return this.patients.pendingDuplicates();
      case 'waiting': return this.agenda.waitingCount();
      case 'toConfirm': return this.agenda.toConfirmCount();
      case 'callbacks': return this.agenda.callbackCount();
      case 'critical': return this.medical.pendingCritical();
      case 'lateCare': return this.medical.lateCare();
      case 'nurseLate': return this.nursing.lateCount();
      case 'labCollections': return this.lab.counts().collections;
      case 'labEntry': return this.lab.counts().entry;
      case 'labValidation': return this.lab.counts().validation;
      case 'cashToCollect': return this.cash.counts().to_collect;
      case 'cashUnpaid': return this.cash.counts().unpaid;
      case 'homeNew': return this.home.counts().new;
      case 'homeValidate': return this.home.counts().to_validate;
      case 'phPrescriptions': return this.pharmacy.counts().prescriptions;
      default: return 0;
    }
  }
}
