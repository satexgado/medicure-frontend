import { Directive, ElementRef, computed, inject, input } from '@angular/core';
import { PatientDrawerService } from './patient-drawer.service';

/**
 * Rend un nom de patient cliquable : ouvre la fiche rapide (tiroir) sans quitter l'écran.
 * `<strong [mcPatient]="row.patient_code">{{ row.patient }}</strong>` ; sans code (patient inconnu aux urgences), rien ne change.
 * À réserver aux noms qui ne sont PAS déjà dans un bouton ou une carte cliquable (leur page de détail, elle, porte le lien).
 * Jamais directement sur un titre (`h1`/`h2`) : envelopper le nom dans un `<span>` pour garder la sémantique du titre.
 */
@Directive({
  selector: '[mcPatient]',
  host: {
    '[attr.role]': 'active() ? "button" : null',
    '[attr.tabindex]': 'active() ? 0 : null',
    '[class.patient-link]': 'active()',
    '[attr.title]': 'active() ? "Voir la fiche rapide" : null',
    '(click)': 'open($event)',
    '(keydown.enter)': 'open($event)',
    '(keydown.space)': 'open($event)',
  },
})
export class PatientLinkDirective {
  /** Code du patient (`MED-NNNNNN`) ; vide = pas de lien. */
  readonly code = input<string | null | undefined>(undefined, { alias: 'mcPatient' });
  /** Nom déjà connu, montré le temps du chargement (facultatif). */
  readonly name = input<string | null | undefined>(undefined, { alias: 'mcPatientName' });

  private readonly drawer = inject(PatientDrawerService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly active = computed(() => !!this.code());

  protected open(event: Event): void {
    const code = this.code();
    if (!code) return;
    // Le nom peut se trouver dans une ligne ou une carte cliquable : le clic ne doit pas aussi l'ouvrir.
    event.stopPropagation();
    event.preventDefault();
    this.drawer.open(code, this.name() ?? undefined, this.host.nativeElement);
  }
}
