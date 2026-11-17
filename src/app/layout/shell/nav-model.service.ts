import { Injectable, computed, inject } from '@angular/core';
import { GROUP_LABEL, NAV_GROUPS, NAV_ITEMS, NavBadge, NavItem, actPermissions, isPinnable } from '../../core/navigation/nav.config';
import { buildSections, principalItems, splitDaily } from '../../core/navigation/nav.util';
import { RoleSignalsService, SignalKey } from '../../core/signals/role-signals.service';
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
 * Visibilité et quotidien suivent les permissions (jamais un nom de rôle) ; seules la fiche praticien, la fiche du personnel et la case « soignant à domicile » sont des données du compte.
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
  private readonly roleSignals = inject(RoleSignalsService);

  /** Tout ce que la personne peut ouvrir. */
  readonly visible = computed<NavItem[]>(() =>
    NAV_ITEMS.filter((item) => this.auth.hasAnyPermission(item.permissions)
      && (!item.practitioner || this.auth.user()?.is_practitioner === true)
      && (!item.staff || this.auth.user()?.has_staff_record === true)
      && (!item.homeCare || this.auth.user()?.home_care === true)),
  );
  private readonly split = computed(() => splitDaily(this.visible(), (item) => this.auth.hasAnyPermission(actPermissions(item))));
  /** Les écrans où la personne peut agir. */
  readonly daily = computed(() => this.split().daily);
  /** Les écrans visibles mais où elle ne peut pas agir (section « Autres écrans »). */
  readonly others = computed(() => this.split().others);
  readonly top = computed(() => this.visible().filter((i) => i.group === 'top'));
  /** Les onglets d'un autre écran (`tabOf`) ne sont pas des entrées du menu : ils vivent dans la barre d'onglets de leur page. */
  private readonly inMenu = (i: NavItem): boolean => !i.tabOf;
  /** Droits que la personne détient dans le module d'un écran (« maternite.* ») : son métier, lu dans ses permissions, jamais un nom de rôle. */
  private readonly affinity = (item: NavItem): number => {
    const module = item.permissions[0]?.split('.')[0];
    if (!module) return 0;
    let n = 0;
    for (const p of this.auth.permissions()) if (p.startsWith(`${module}.`)) n++;
    return n;
  };
  readonly principal = computed(() => principalItems(this.daily().filter(this.inMenu), this.state.pins(), this.visible().filter(this.inMenu), this.affinity));
  readonly sections = computed(() => buildSections(NAV_GROUPS, this.daily().filter(this.inMenu), this.principal(), this.others().filter(this.inMenu)));

  /** Écrans sur lesquels la personne peut choisir d'ouvrir l'application (« Mon espace » : écran de démarrage) : tout ce qu'elle voit du menu, accueil exclu. */
  readonly landingChoices = computed(() => this.visible().filter(isPinnable).map((i) => ({ path: i.path, label: i.label, group: GROUP_LABEL[i.group] })));

  /** Domaines où la personne consulte sans agir (« Autres écrans ») : sert l'encart « votre profil consulte » de l'accueil. */
  readonly readOnlyGroups = computed(() => [...new Set(this.others().filter((i) => i.group !== 'top' && i.group !== 'footer').map((i) => GROUP_LABEL[i.group]))]);

  /** Premier élément de la pastille d'une entrée (nom, heure ; jamais de donnée médicale), ou null. */
  first(item: NavItem): string | null {
    return item.badge ? this.firstOf(item.badge) : null;
  }

  /** Compteur de la pastille d'une entrée (0 = pas de pastille). */
  badge(item: NavItem): number {
    return item.badge ? this.count(item.badge) : 0;
  }

  private firstOf(badge: NavBadge): string | null {
    switch (badge) {
      case 'toConfirm': return this.agenda.firstToConfirm();
      case 'waiting': return this.agenda.firstWaiting();
      case 'callbacks': return this.agenda.firstCallback();
      case 'critical': return this.medical.firstCritical();
      case 'lateCare': return this.medical.firstLateCare();
      case 'nurseLate': return this.nursing.firstLate();
      case 'labCollections': return this.lab.counts().first?.collections ?? null;
      case 'labEntry': return this.lab.counts().first?.entry ?? null;
      case 'labValidation': return this.lab.counts().first?.validation ?? null;
      case 'labQueue': { const f = this.lab.counts().first; return f?.validation ?? f?.entry ?? f?.collections ?? null; }
      case 'cashToCollect': return this.cash.counts().first?.to_collect ?? null;
      case 'cashUnpaid': return this.cash.counts().first?.unpaid ?? null;
      case 'homeNew': return this.home.counts().first?.new ?? null;
      case 'homeValidate': return this.home.counts().first?.to_validate ?? null;
      case 'phPrescriptions': return this.pharmacy.counts().first?.prescriptions ?? null;
      default: return this.roleSignals.first(badge as SignalKey);
    }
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
      // Une seule entrée « Suivi des demandes » : la somme des trois files (prélever, saisir, valider).
      case 'labQueue': { const c = this.lab.counts(); return c.collections + c.entry + c.validation; }
      case 'cashToCollect': return this.cash.counts().to_collect;
      case 'cashUnpaid': return this.cash.counts().unpaid;
      case 'homeNew': return this.home.counts().new;
      case 'homeValidate': return this.home.counts().to_validate;
      case 'phPrescriptions': return this.pharmacy.counts().prescriptions;
      default: return this.roleSignals.count(badge as SignalKey);
    }
  }
}
