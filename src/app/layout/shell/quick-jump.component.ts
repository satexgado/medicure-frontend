import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, catchError, debounceTime, map, of, switchMap } from 'rxjs';
import { Permission } from '../../core/models/auth/permission.enum';
import { GROUP_LABEL, MAX_PINS, NavItem, isPinnable } from '../../core/navigation/nav.config';
import { fold } from '../../core/navigation/nav.util';
import { AuthService } from '../../core/services/auth.service';
import { PatientDrawerService } from '../../shared/patient-drawer/patient-drawer.service';
import { RecentPatientsService } from '../../shared/patient-drawer/recent-patients.service';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { Place } from '../../core/navigation/wayfinding';
import { NavModel } from './nav-model.service';
import { WayfindingService } from './wayfinding.service';
import { SidebarState } from './sidebar-state.service';
import { PATIENT_SEARCH_ENTRY, SEARCH_MIN, SearchDocument, SearchPatient, SearchResult, UniversalSearchService } from './search/universal-search.service';

interface Head {
  /** Titre de la section, écrit devant sa première ligne. */
  head: string | null;
}

/** Nombre d'endroits proposés par « Reprendre ». */
const RESUME_MAX = 5;

/** Une ligne de la recherche universelle : un patient, un document, un écran, ou un geste (créer, tout voir). */
export type Entry =
  | (Head & { kind: 'patient'; patient: SearchPatient })
  | (Head & { kind: 'recent'; code: string; name: string })
  | (Head & { kind: 'place'; place: Place })
  | (Head & { kind: 'doc'; doc: SearchDocument })
  | (Head & { kind: 'screen'; item: NavItem })
  | (Head & { kind: 'create'; name: string })
  | (Head & { kind: 'all'; q: string });

type Bare<T> = T extends unknown ? Omit<T, 'head'> : never;

interface Destination {
  commands: string[];
  queryParams?: Record<string, string>;
  label: string;
  icon: string;
}

/**
 * Recherche universelle (Ctrl/Cmd + K, ou la barre de l'en-tête, ou « / ») : UNE saisie pour retrouver un patient (nom, téléphone, MED-…,
 * numéro du jour « #42 »), une facture (FAC-…), une demande d'analyses (DEM-…) ou un écran parmi ceux que la personne a le droit de voir.
 * Avant la première lettre : les patients ouverts pendant la session, puis les écrans. Entrée ouvre la fiche rapide d'un patient (jamais
 * le dossier sans qu'on l'ait demandé), Maj + Entrée ouvre son dossier ; Ctrl + Entrée épingle un écran.
 *
 * Ce que chaque famille montre est décidé par le serveur selon les droits (`GET /api/search`) ; l'interface ne devine rien.
 */
@Component({
  imports: [IconComponent],
  selector: 'app-quick-jump',
  templateUrl: './quick-jump.component.html',
  styleUrl: './quick-jump.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuickJumpComponent {
  private readonly model = inject(NavModel);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly api = inject(UniversalSearchService);
  private readonly drawer = inject(PatientDrawerService);
  private readonly recents = inject(RecentPatientsService);
  private readonly state = inject(SidebarState);
  private readonly way = inject(WayfindingService);
  private readonly opener = typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly term$ = new Subject<string>();

  readonly closed = output<void>();
  protected readonly query = signal('');
  protected readonly index = signal(0);
  protected readonly notice = signal('');
  /** Réponse du serveur à la dernière saisie envoyée (patients, documents). */
  protected readonly found = signal<SearchResult | null>(null);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);

  /** Le serveur ne cherche des patients que pour qui peut au moins lire une fiche rapide. */
  protected readonly canSearch = computed(() => PATIENT_SEARCH_ENTRY.some((p) => this.auth.hasPermission(p)));
  protected readonly canCreate = computed(() => this.auth.hasPermission(Permission.DossierAdminCreer));
  protected readonly canList = computed(() => this.auth.hasPermission(Permission.DossierAdminVoir));

  /** Les résultats affichés répondent à la saisie courante (sinon ils datent de la lettre d'avant : atténués, et Entrée n'y touche pas). */
  protected readonly settled = computed(() => {
    const q = this.query().trim();
    return q.length >= SEARCH_MIN && this.found()?.q === q && !this.loading();
  });

  protected readonly entries = computed<Entry[]>(() => {
    const q = this.query().trim();
    const out: Entry[] = [];
    const add = (head: string, rows: Bare<Entry>[]): void => rows.forEach((r, i) => out.push({ ...r, head: i === 0 ? head : null } as Entry));

    const screens = this.screens();
    if (!q) {
      add('Patients récents', this.recents.list().map((p) => ({ kind: 'recent', code: p.code, name: p.name })));
      add('Reprendre', this.resumable().map((place) => ({ kind: 'place', place })));
      add('Écrans', screens.map((item) => ({ kind: 'screen', item })));
      return out;
    }

    const found = this.canSearch() && q.length >= SEARCH_MIN ? this.found() : null;
    const patients: Bare<Entry>[] = (found?.patients ?? []).map((patient) => ({ kind: 'patient', patient }));
    const docs: Bare<Entry>[] = (found?.documents ?? []).map((doc) => ({ kind: 'doc', doc }));
    // Une saisie qui ressemble à un code de document met les documents en tête.
    const docsFirst = /^(fac|dem)/i.test(q) && docs.length > 0;
    if (docsFirst) add('Documents', docs);
    add('Patients', patients);
    if (!docsFirst) add('Documents', docs);
    add('Écrans', screens.map((item) => ({ kind: 'screen', item })));

    const settled = this.settled();
    if (settled && found && found.patients.length === 0 && this.canCreate() && this.looksLikeName(q)) {
      add('Pas de dossier ?', [{ kind: 'create', name: q }]);
    }
    if (found && found.more && this.canList()) add('Plus de résultats', [{ kind: 'all', q }]);
    return out;
  });

  /** Derniers endroits ouverts (écrans et pages de détail), sauf celui où l'on est : on y reprend où l'on s'était arrêté, avec ses paramètres. */
  private readonly resumable = computed<Place[]>(() => {
    const here = this.way.current()?.key;
    return this.way.recent().filter((p) => p.key !== here).slice(0, RESUME_MAX);
  });

  /** Écrans permis dont le nom correspond à la saisie (tous, sans saisie). */
  private readonly screens = computed<NavItem[]>(() => {
    const visible = this.model.visible();
    const words = fold(this.query()).split(/\s+/).filter(Boolean);
    if (words.length === 0) return visible;
    return visible.filter((item) => {
      const haystack = fold(`${item.label} ${GROUP_LABEL[item.group]}`);
      return words.every((w) => haystack.includes(w));
    });
  });

  protected readonly active = computed<Entry | null>(() => this.entries()[this.index()] ?? null);

  /** Ligne d'aide du bas : elle suit la ligne choisie. */
  protected readonly hint = computed(() => {
    const e = this.active();
    const base = '↑ ↓ pour choisir · Échap pour fermer';
    if (!e) return `${base} · tapez un nom, un identifiant (MED-…), « #42 » (numéro du jour), FAC-… ou DEM-…`;
    if (e.kind === 'patient' || e.kind === 'recent') {
      const d = this.dossierFor(e.kind === 'patient' ? e.patient.code : e.code);
      return `↵ Fiche rapide${d ? ` · Maj ↵ ${d.label}` : ''} · ${base}`;
    }
    if (e.kind === 'screen') return `↵ Ouvrir · Ctrl ↵ épingler ou retirer · ${base}`;
    return `↵ Ouvrir · ${base}`;
  });

  protected readonly statusText = computed(() => {
    if (this.failed()) return 'Recherche de patients indisponible (réseau ?) : les écrans restent accessibles.';
    if (this.loading()) return 'Recherche en cours…';
    return '';
  });

  /** Annonce pour les lecteurs d'écran, une fois la réponse reçue. */
  protected readonly announce = computed(() => {
    if (!this.settled()) return '';
    const f = this.found();
    if (!f) return '';
    const n = f.patients.length + f.documents.length;
    return n === 0 ? 'Aucun patient ni document trouvé.' : `${n} résultat${n > 1 ? 's' : ''} : patients et documents.`;
  });

  constructor() {
    afterNextRender(() => this.input().nativeElement.focus());
    this.term$
      .pipe(
        debounceTime(180),
        switchMap((q) => (q.length < SEARCH_MIN || !this.canSearch()
          ? of({ result: null as SearchResult | null, failed: false })
          : this.api.search(q).pipe(map((result) => ({ result: result as SearchResult | null, failed: false })), catchError(() => of({ result: null as SearchResult | null, failed: true }))))),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(({ result, failed }) => {
        this.loading.set(false);
        this.failed.set(failed);
        this.found.set(result);
        if (result) this.index.set(0);
      });
  }

  protected groupOf(item: NavItem): string {
    return GROUP_LABEL[item.group];
  }

  protected type(value: string): void {
    this.query.set(value);
    this.index.set(0);
    this.notice.set('');
    const q = value.trim();
    if (this.canSearch() && q.length >= SEARCH_MIN) {
      this.loading.set(true);
      this.failed.set(false);
    } else {
      this.loading.set(false);
      this.failed.set(false);
      this.found.set(null);
    }
    this.term$.next(q);
  }

  protected onKey(event: KeyboardEvent): void {
    const count = this.entries().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (count) this.index.update((i) => (i + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (count) this.index.update((i) => (i - 1 + count) % count);
        break;
      case 'Enter': {
        event.preventDefault();
        const entry = this.entries()[this.index()];
        if (!entry) break;
        // Ctrl/Cmd + Entrée épingle ou retire l'écran choisi ; Maj + Entrée ouvre le dossier d'un patient ; Entrée seul ouvre la ligne.
        if (entry.kind === 'screen' && (event.ctrlKey || event.metaKey)) this.pin(entry.item);
        else this.choose(entry, event.shiftKey);
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
      case 'Tab':
        event.preventDefault(); // la fenêtre ne contient qu'un champ : le focus y reste
        break;
    }
  }

  /** Ouvre une ligne. Un résultat qui ne répond pas encore à la saisie n'est jamais ouvert « à l'aveugle » (Entrée ne vise pas un autre patient). */
  protected choose(entry: Entry, dossier = false, byClick = false): void {
    const live = entry.kind === 'screen' || entry.kind === 'recent' || entry.kind === 'place';
    if (!live && !byClick && !this.settled()) {
      this.notice.set('Recherche en cours : patientez un instant avant de choisir.');
      return;
    }
    switch (entry.kind) {
      case 'screen':
        this.go(entry.item);
        break;
      case 'patient':
        this.openPatient(entry.patient.code, entry.patient.name, dossier);
        break;
      case 'recent':
        this.openPatient(entry.code, entry.name, dossier);
        break;
      case 'place':
        this.way.resume(entry.place);
        this.closed.emit();
        break;
      case 'doc':
        this.navigate(entry.doc.kind === 'invoice' ? ['/caisse/jour'] : ['/laboratoire/suivi'], entry.doc.kind === 'invoice' ? { facture: entry.doc.code } : { demande: entry.doc.code });
        break;
      case 'create':
        this.navigate(['/patients/nouveau'], { nom: entry.name });
        break;
      case 'all':
        this.navigate(['/patients'], { q: entry.q });
        break;
    }
  }

  protected openPatient(code: string, name: string, dossier = false): void {
    const target = dossier ? this.dossierFor(code) : null;
    if (target) {
      this.navigate(target.commands, target.queryParams);
      return;
    }
    // La fiche rapide s'ouvre sans quitter l'écran ; le focus y entre (la recherche, démontée, ne le réclame pas).
    this.closed.emit();
    this.drawer.open(code, name, this.opener);
  }

  /**
   * Où mène « le dossier » d'un patient pour CETTE personne : sa vue métier (médical, sinon administratif, sinon soins), sinon l'Historique, qui s'ouvre à
   * tout profil de la recherche. Mêmes noms que la barre des vues du patient (`patient-views.ts`).
   */
  protected dossierFor(code: string): Destination | null {
    if (this.auth.hasPermission(Permission.DossierMedicalVoir)) return { commands: ['/medecin/patient', code], label: 'Médical', icon: 'folder_shared' };
    if (this.auth.hasPermission(Permission.DossierAdminVoir)) return { commands: ['/patients', code], label: 'Administratif', icon: 'badge' };
    if (this.auth.hasPermission(Permission.PrescriptionsSoinsVoir)) return { commands: ['/infirmier/patient', code], queryParams: { from: 'recherche' }, label: 'Soins', icon: 'medication' };
    return { commands: ['/patients', code, 'historique'], label: 'Historique', icon: 'history' };
  }

  protected canPin(item: NavItem): boolean {
    return isPinnable(item);
  }

  protected pinned(item: NavItem): boolean {
    return this.state.isPinned(item.path);
  }

  protected pin(item: NavItem): void {
    if (!isPinnable(item)) return;
    const wasPinned = this.pinned(item);
    this.notice.set(
      !this.state.togglePin(item.path)
        ? `${MAX_PINS} écrans épinglés au maximum : retirez-en un d'abord.`
        : wasPinned ? `« ${item.label} » retiré de « Principal ».` : `« ${item.label} » épinglé en tête de « Principal ».`,
    );
  }

  protected go(item: NavItem): void {
    // Choisir un écran dans la liste est un déplacement du menu : on repart de zéro (pas de « Retour »).
    this.way.mark('root');
    void this.router.navigateByUrl(item.path);
    this.closed.emit();
  }

  protected close(): void {
    this.closed.emit();
    this.opener?.focus?.();
  }

  protected sexAge(p: SearchPatient): string {
    const sex = p.sexe === 'F' ? 'Femme' : p.sexe === 'M' ? 'Homme' : '';
    const age = p.age !== null && p.age !== undefined ? `${p.age} ans` : '';
    return [sex, age].filter(Boolean).join(' · ');
  }

  private navigate(commands: string[], queryParams?: Record<string, string>): void {
    void this.router.navigate(commands, { queryParams });
    this.closed.emit();
  }

  /** Une saisie qui peut être un nom (des lettres, aucun chiffre, pas un code de document) : on peut proposer d'ouvrir un dossier à ce nom. */
  private looksLikeName(q: string): boolean {
    return /\p{L}/u.test(q) && !/\d/.test(q) && !/^(fac|dem|med|rec)-/i.test(q.replace(/\s+/g, ''));
  }
}
