import { ChangeDetectionStrategy, Component, HostListener, computed, inject } from '@angular/core';
import { formatDate } from '../../../core/utils/date.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientFileStore } from '../data/patient-file.store';
import { sparkline } from '../data/sparkline.util';

const FLAG_LABEL: Record<string, string> = { H: 'Haut', B: 'Bas', C: 'Critique' };

/**
 * Tiroir « Dossier » de la consultation : ce qu'il faut relire sans quitter l'examen (antécédents, traitements, 3 dernières constantes
 * datées, résultats validés récents, 2 consultations précédentes). SANS voile ni `inert` : la consultation reste utilisable à côté.
 * Les données viennent de `PatientFileStore` (déjà chargé par le bandeau patient) : aucun appel de plus.
 */
@Component({
  selector: 'app-dossier-drawer',
  imports: [IconComponent],
  template: `
    @if (store.dossierOpen() && file(); as f) {
      <aside class="dd" role="complementary" aria-label="Dossier du patient">
        <header class="dd__head">
          <div class="dd__who"><strong>Dossier · {{ f.patient.nom_complet }}</strong><small>{{ f.patient.code }}</small></div>
          <button type="button" class="dd__close" (click)="store.dossierOpen.set(false)" aria-label="Fermer le dossier"><mc-icon name="close" aria-hidden="true"></mc-icon></button>
        </header>
        <div class="dd__body">
          <section aria-labelledby="dd-ant">
            <h3 id="dd-ant">Antécédents</h3>
            <ul>@for (a of f.antecedents; track a.label) { <li>{{ a.label }}</li> } @empty { <li class="dd__none">Aucun renseigné</li> }</ul>
          </section>
          <section aria-labelledby="dd-trt">
            <h3 id="dd-trt">Traitements en cours</h3>
            <ul>@for (t of f.traitements; track t.label) { <li>{{ t.label }}</li> } @empty { <li class="dd__none">Aucun renseigné</li> }</ul>
          </section>
          <section aria-labelledby="dd-vit">
            <h3 id="dd-vit">Dernières constantes</h3>
            @for (v of f.vitals.recent; track v.date + v.recorded_at) {
              <div class="dd__vital">
                <span class="dd__date">{{ date(v.date) }}</span>
                <span [class.dd__flag]="v.flags['blood_pressure']">TA {{ v.systolic ?? '—' }}/{{ v.diastolic ?? '—' }}@if (v.flags['blood_pressure']) { <span class="sr-only"> hors norme</span> }</span>
                <span [class.dd__flag]="v.flags['pulse']">Pouls {{ v.pulse ?? '—' }}</span>
                <span [class.dd__flag]="v.flags['temperature']">T° {{ v.temperature ?? '—' }}</span>
                <span [class.dd__flag]="v.flags['spo2']">SpO₂ {{ v.spo2 ?? '—' }}</span>
              </div>
            } @empty { <p class="dd__none">Aucune constante enregistrée.</p> }
            @if (pulse(); as pts) { <svg class="dd__spark" viewBox="0 0 96 32" role="img" aria-label="Tendance du pouls"><polyline [attr.points]="pts" fill="none" stroke="currentColor" stroke-width="2" /></svg> }
          </section>
          <section aria-labelledby="dd-res">
            <h3 id="dd-res">Résultats récents</h3>
            @for (r of f.recent_results; track $index) {
              <div class="dd__result">
                <span class="dd__label">{{ r.label }}<small>{{ date(r.date) }}</small></span>
                <span>{{ r.value }}{{ r.unit ? ' ' + r.unit : '' }}</span>
                @if (r.flag) { <span class="status" [class]="'status status--' + (r.flag === 'C' ? 'danger' : 'warning')">{{ flag(r.flag) }}</span> }
              </div>
            } @empty { <p class="dd__none">Aucun résultat validé récent.</p> }
          </section>
          <section aria-labelledby="dd-prev">
            <h3 id="dd-prev">Consultations précédentes</h3>
            @for (c of previous(); track c.id) {
              <p class="dd__prev"><strong>{{ date(c.date) }}</strong> · {{ c.title }}</p>
            } @empty { <p class="dd__none">Aucune consultation précédente.</p> }
          </section>
        </div>
        <footer class="dd__foot">
          <a class="btn btn--secondary" [href]="'/medecin/patient/' + f.patient.code" target="_blank" rel="noopener"><mc-icon name="folder_shared" aria-hidden="true"></mc-icon>Dossier complet (nouvel onglet)</a>
        </footer>
      </aside>
    }
  `,
  styles: `
    .dd { position: fixed; top: var(--header-h); right: 0; bottom: 0; z-index: var(--z-popover); width: min(440px, 100vw); display: flex; flex-direction: column; background: var(--color-surface); border-left: 1px solid var(--color-border); box-shadow: var(--shadow-lg); }
    .dd__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-3) var(--space-4); border-bottom: 1px solid var(--color-border); }
    .dd__who { display: flex; flex-direction: column; min-width: 0; }
    .dd__who small, .dd__date, .dd__label small { color: var(--color-text-tertiary); font-size: var(--text-sm); }
    .dd__close { width: var(--control-h); height: var(--control-h); display: grid; place-items: center; border: 0; border-radius: var(--radius-md); background: transparent; color: var(--color-text-secondary); font-size: var(--text-xl); cursor: pointer; }
    .dd__close:hover { background: var(--color-sunken); }
    .dd__close:focus-visible { outline: none; box-shadow: var(--shadow-focus); }
    .dd__body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-4); }
    .dd h3 { margin: 0 0 var(--space-2); color: var(--color-text-tertiary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .dd ul { margin: 0; padding-left: var(--space-4); }
    .dd__none { color: var(--color-text-secondary); list-style: none; margin: 0; }
    .dd__vital { display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-3); padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border); font-family: var(--font-mono); font-size: var(--text-sm); }
    .dd__flag { color: var(--color-warning-text); font-weight: var(--font-weight-bold); }
    .dd__spark { width: 96px; height: 32px; margin-top: var(--space-2); color: var(--color-accent); }
    .dd__result { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-2) 0; border-bottom: 1px solid var(--color-border); }
    .dd__label { flex: 1; min-width: 0; display: flex; flex-direction: column; font-weight: var(--font-weight-semibold); }
    .dd__prev { margin: 0 0 var(--space-1); }
    .dd__foot { padding: var(--space-3) var(--space-4); border-top: 1px solid var(--color-border); }
    .dd__foot .btn { width: 100%; justify-content: center; text-decoration: none; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DossierDrawerComponent {
  protected readonly store = inject(PatientFileStore);
  protected readonly file = this.store.file;
  protected readonly date = formatDate;

  protected readonly pulse = computed(() => {
    const values = (this.file()?.vitals.recent ?? []).map((v) => v.pulse).filter((p): p is number => p !== null).reverse();
    return values.length > 1 ? sparkline(values) : '';
  });
  protected readonly previous = computed(() =>
    (this.file()?.chronology ?? []).filter((e) => e.kind === 'Consultation').slice(0, 2),
  );

  protected flag(code: string): string {
    return FLAG_LABEL[code] ?? code;
  }

  /** Échap referme le tiroir (il ne prend pas le focus : on peut continuer d'écrire dans la consultation). */
  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.store.dossierOpen()) this.store.dossierOpen.set(false);
  }
}
