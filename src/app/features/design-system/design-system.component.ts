import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ThemeService } from '../../core/theme/theme.service';
import { ICON_MAP } from '../../shared/ui/icon/icon-map';
import { IconComponent } from '../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../shared/patient-drawer/patient-link.directive';

/**
 * Page de style vivante (développement seulement, route `/design-system`) : jetons, composants et icônes dans le thème courant.
 * Banc d'essai visuel du redesign : tout ce qui s'y voit lit les jetons de `styles/_tokens.scss`.
 */
@Component({
  selector: 'app-design-system',
  imports: [IconComponent, PatientLinkDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page page--wide ds">
      <div class="page__head">
        <div>
          <span class="page__eyebrow">Développement</span>
          <h1 class="page__title">Design system</h1>
        </div>
        <button type="button" class="btn btn--secondary" (click)="theme.toggle()">
          <mc-icon [name]="theme.effective() === 'dark' ? 'light_mode' : 'bedtime'" aria-hidden="true"></mc-icon>
          {{ theme.effective() === 'dark' ? 'Mode clair' : 'Mode sombre' }}
        </button>
      </div>

      <section class="panel">
        <h2 class="panel__title">Couleurs</h2>
        <div class="ds__swatches">
          @for (c of colors; track c) {
            <div class="ds__swatch"><span class="ds__chip" [style.background]="'var(' + c + ')'"></span><code>{{ c }}</code></div>
          }
        </div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Typographie</h2>
        <p class="text-3xl" style="font-weight: 800; letter-spacing: -0.02em">Plus Jakarta Sans 32 / 800</p>
        <p class="text-2xl">Titre de page 24 px — Polyclinique Hèrè de Kati</p>
        <p class="text-xl">Titre de section 20 px</p>
        <p class="text-lg">Texte de 16 px</p>
        <p class="text-base">Texte courant de 14 px : le patient BALLO Ramata, 36 ans.</p>
        <p class="text-sm">Contrôles et tableaux, 13 px.</p>
        <p class="text-xs">Légendes, 12 px.</p>
        <p class="mono">MED-007120 · FAC-0611-0007 · DEM-0311-0042 · 14:35 · 125 000 FCFA (JetBrains Mono)</p>
      </section>

      <section class="panel">
        <h2 class="panel__title">Boutons</h2>
        <div class="ds__row">
          <button type="button" class="btn btn--primary">Primaire</button>
          <button type="button" class="btn btn--secondary">Secondaire</button>
          <button type="button" class="btn btn--ghost">Fantôme</button>
          <button type="button" class="btn btn--danger">Danger</button>
          <button type="button" class="btn btn--success">Succès</button>
          <button type="button" class="btn btn--primary" disabled>Désactivé</button>
          <button type="button" class="btn btn--primary btn--sm">Petit</button>
          <button type="button" class="btn btn--primary btn--lg"><mc-icon name="add" aria-hidden="true"></mc-icon>Grand</button>
          <button type="button" class="icon-btn" aria-label="Modifier"><mc-icon name="edit_note" aria-hidden="true"></mc-icon></button>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Champs</h2>
        <div class="form-grid">
          <div class="field"><label for="ds1">Nom</label><input id="ds1" class="input" placeholder="Nom du patient" /></div>
          <div class="field"><label for="ds2">Sexe</label><select id="ds2" class="select"><option>Femme</option><option>Homme</option></select></div>
          <div class="field"><label for="ds3">Identifiant</label><input id="ds3" class="input mono" value="MED-007120" /></div>
          <div class="field"><label for="ds4">Désactivé</label><input id="ds4" class="input" disabled value="Lecture seule" /></div>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Puces, onglets, badges</h2>
        <div class="chips">
          <button type="button" class="chip chip--on">Tout</button><button type="button" class="chip">Consultations</button><button type="button" class="chip">Résultats</button>
        </div>
        <div class="segmented"><button type="button" class="segmented--on">Jour</button><button type="button">Semaine</button></div>
        <div class="tabs">
          <button type="button" class="tabs__tab tabs__tab--on">Résumé</button><button type="button" class="tabs__tab">Ordonnance</button><button type="button" class="tabs__tab">Examens</button>
        </div>
        <div class="ds__row">
          <span class="status">Neutre</span><span class="status status--primary">Primaire</span><span class="status status--success">Validé</span>
          <span class="status status--warning">En attente</span><span class="status status--danger">Critique</span><span class="status status--info">Programmé</span>
          <span class="pill">À traiter</span>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Bandeaux et état vide</h2>
        <div class="notice"><mc-icon name="info" aria-hidden="true"></mc-icon>Information : le dossier est en lecture seule.</div>
        <div class="notice notice--success"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Enregistré.</div>
        <div class="notice notice--warning"><mc-icon name="warning" aria-hidden="true"></mc-icon>Allergie à la pénicilline non levée.</div>
        <div class="notice notice--danger"><mc-icon name="error" aria-hidden="true"></mc-icon>Résultat critique : appelez le prescripteur.</div>
        <div class="empty"><span class="empty__icon"><mc-icon name="person_search" aria-hidden="true"></mc-icon></span><strong>Aucun patient trouvé</strong><span>Vérifiez l'orthographe.</span></div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Triage, toast, modale</h2>
        <div class="ds__row">
          @for (n of [1, 2, 3, 4, 5]; track n) {
            <span class="ds__triage" [style.background]="'var(--triage-' + n + '-bg)'" [style.color]="'var(--triage-' + n + '-fg)'">{{ n }}</span>
          }
          <button type="button" class="btn btn--secondary" (click)="modal.set(true)">Ouvrir une modale</button>
          <button type="button" class="btn btn--secondary" (click)="toast.set(!toast())">Basculer un toast</button>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel__title">Fiche patient rapide et onglets de section</h2>
        <p>Un nom de patient souligné en pointillés ouvre la fiche rapide (tiroir lecture seule) :
          <strong [mcPatient]="'MED-003187'" mcPatientName="SANGARÉ Kadiatou">SANGARÉ Kadiatou</strong>
          <span class="adm-muted"> (exemple du jeu de démonstration ; directive <code>[mcPatient]</code>, jamais sur un titre ni dans un bouton).</span></p>
        <div class="tabs" role="presentation">
          <span class="tabs__tab tabs__tab--on">À encaisser</span><span class="tabs__tab">Impayés</span><span class="tabs__tab">Opérations</span>
        </div>
        <p class="adm-muted">Les onglets de section (<code>&lt;mc-section-tabs [paths]&gt;</code>) reprennent libellé, droit et pastille de l’entrée du menu.</p>
      </section>

      <section class="panel">
        <h2 class="panel__title">Icônes ({{ icons.length }})</h2>
        <div class="ds__icons">
          @for (i of icons; track i) {
            <div class="ds__icon"><mc-icon [name]="i" aria-hidden="true"></mc-icon><small>{{ i }}</small></div>
          }
        </div>
      </section>
    </div>

    @if (modal()) {
      <div class="modal-backdrop" (click)="modal.set(false)">
        <div class="modal" role="dialog" aria-modal="true" aria-label="Exemple" (click)="$event.stopPropagation()">
          <div class="modal__body"><strong class="modal__title">Confirmer l'action ?</strong><span>Exemple de fenêtre de confirmation.</span></div>
          <div class="modal__actions"><button type="button" class="btn btn--ghost" (click)="modal.set(false)">Annuler</button><button type="button" class="btn btn--primary" (click)="modal.set(false)">Confirmer</button></div>
        </div>
      </div>
    }
    @if (toast()) {
      <div class="toast" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Dossier enregistré<button type="button" class="toast__action" (click)="toast.set(false)">Fermer</button></div>
    }
  `,
  styles: `
    .ds__swatches { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: var(--space-3); }
    .ds__swatch { display: flex; align-items: center; gap: var(--space-2); font-size: var(--text-xs); }
    .ds__chip { width: 36px; height: 36px; border: 1px solid var(--color-border); border-radius: var(--radius-md); flex: none; }
    .ds__row { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-3); }
    .ds__triage { width: 44px; height: 44px; display: grid; place-items: center; border-radius: var(--radius-md); font-weight: var(--font-weight-bold); font-size: var(--text-xl); }
    .ds__icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); gap: var(--space-2); }
    .ds__icon { display: flex; flex-direction: column; align-items: center; gap: var(--space-1); padding: var(--space-3) var(--space-2); border: 1px solid var(--color-border); border-radius: var(--radius-md); text-align: center; word-break: break-all; }
    .ds__icon small { color: var(--color-text-tertiary); font-size: 10px; }
  `,
})
export class DesignSystemComponent {
  protected readonly theme = inject(ThemeService);
  protected readonly modal = signal(false);
  protected readonly toast = signal(false);
  protected readonly icons = Object.keys(ICON_MAP);
  protected readonly colors = [
    '--color-bg', '--color-surface', '--color-surface-2', '--color-sunken', '--color-border', '--color-border-strong',
    '--color-text-primary', '--color-text-secondary', '--color-text-tertiary',
    '--color-accent', '--color-accent-hover', '--color-accent-tint', '--color-accent-text',
    '--color-success', '--color-success-tint', '--color-success-text',
    '--color-warning', '--color-warning-tint', '--color-warning-text',
    '--color-danger', '--color-danger-tint', '--color-danger-text',
    '--color-info', '--color-info-tint', '--color-info-text',
    '--color-offline', '--color-severe-text', '--triage-1-bg', '--triage-3-bg', '--triage-5-bg',
  ];
}
