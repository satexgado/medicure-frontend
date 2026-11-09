import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RefPage } from '../data/ref-page';
import { Bounds, LabParamBody, RefLab, RefLabParam, RefLabTest } from '../data/reference.model';
import { ReferenceService } from '../data/reference.service';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

type BoundKey = 'ref_f' | 'ref_m' | 'ref_c' | 'crit';
const BOUNDS: { key: BoundKey; label: string }[] = [
  { key: 'ref_f', label: 'Femme' }, { key: 'ref_m', label: 'Homme' }, { key: 'ref_c', label: 'Enfant' }, { key: 'crit', label: 'Seuils critiques' },
];

/**
 * Examens du laboratoire : tube et paramètres (unité, références femme / homme / enfant, seuils critiques). Les références sont copiées sur chaque résultat à la saisie :
 * en changer une n’altère aucun résultat déjà rendu. Le signalement H / B / C est calculé par le serveur ; cet écran ne fait que saisir les bornes.
 */
@Component({
  imports: [IconComponent],
  selector: 'app-ref-lab',
  template: `
    @if (data(); as d) {
      <div class="bl-stack">
        <p class="adm-muted">Un examen = un tarif de la catégorie « Analyse » (Référentiels → Finances) + un tube + au moins un paramètre. Laissez les bornes vides pour un examen qualitatif (jamais signalé H/B/C).</p>
        @for (t of d.tests; track t.id) {
          <section class="panel panel--flush" [class.ref-off]="!t.active" [attr.aria-label]="t.label">
            <button type="button" class="ref-acc" [attr.aria-expanded]="open() === t.id" (click)="open.set(open() === t.id ? null : t.id)">
              <span class="ref-swatch" [style.background]="t.tube_color"></span>
              <strong>{{ t.label }}</strong><small class="adm-muted"> {{ t.code }} · {{ t.tube_label }} · {{ t.parameters.length }} paramètre(s)</small>
              <mc-icon [name]="open() === t.id ? 'expand_less' : 'expand_more'" aria-hidden="true"></mc-icon>
            </button>
            @if (open() === t.id) {
              <div class="ref-room">
                <div class="ref-row">
                  <input class="adm-input" [attr.aria-label]="'Tube de ' + t.label" maxlength="60" [value]="t.tube_label" [disabled]="!canEdit()" (change)="act(api.updateLabTest(t.id, { tube_label: value($event) }), 'Tube modifié (tracé).')" />
                  <input type="color" class="ref-color" [attr.aria-label]="'Couleur du tube de ' + t.label" [value]="t.tube_color" [disabled]="!canEdit()" (change)="act(api.updateLabTest(t.id, { tube_color: value($event) }), 'Tube modifié (tracé).')" />
                  @if (canValidate()) { <button type="button" class="btn btn--outline btn--sm" (click)="act(api.setLabTariffActive(t.tariff_id, !t.active), t.active ? 'Examen désactivé.' : 'Examen réactivé.')">{{ t.active ? 'Désactiver l’examen' : 'Réactiver l’examen' }}</button> }
                </div>
                @for (p of t.parameters; track p.id) {
                  <div class="ref-lab" [class.ref-off]="!p.active">
                    <input class="adm-input" [attr.aria-label]="'Paramètre ' + p.label" maxlength="80" [value]="draft(p).label" [disabled]="!canEdit()" (input)="edit(p, { label: value($event) })" />
                    <input class="adm-input ref-tiny" placeholder="unité" [attr.aria-label]="'Unité de ' + p.label" maxlength="20" [value]="draft(p).unit" [disabled]="!canEdit()" (input)="edit(p, { unit: value($event) })" />
                    @for (b of bounds; track b.key) {
                      <span class="ref-bounds"><small class="adm-muted">{{ b.label }}</small>
                        <input class="adm-input ref-tiny" inputmode="decimal" [attr.aria-label]="b.label + ' bas de ' + p.label" [value]="shown(p, b.key, 0)" [disabled]="!canEdit()" (input)="bound(p, b.key, 0, value($event))" />
                        <input class="adm-input ref-tiny" inputmode="decimal" [attr.aria-label]="b.label + ' haut de ' + p.label" [value]="shown(p, b.key, 1)" [disabled]="!canEdit()" (input)="bound(p, b.key, 1, value($event))" /></span>
                    }
                    <span class="ref-lab__actions">
                      @if (canEdit() && dirty(p)) { <button type="button" class="btn btn--primary btn--sm" [disabled]="busy()" (click)="save(p)">Enregistrer</button> }
                      @if (canValidate()) {
                        <button type="button" class="btn btn--outline btn--sm" (click)="act(api.setLabParameterActive(p.id, !p.active), p.active ? 'Paramètre désactivé.' : 'Paramètre réactivé.')">{{ p.active ? 'Désactiver' : 'Réactiver' }}</button>
                        @if (!p.used) { <button type="button" class="btn btn--ghost btn--sm" (click)="act(api.deleteLabParameter(p.id), 'Paramètre supprimé (tracé).')">Supprimer</button> }
                      }
                    </span>
                  </div>
                }
                @if (canCreate()) {
                  <div class="ref-add ref-pad">
                    <input class="adm-input" placeholder="Nouveau paramètre (ex. Urée)" [attr.aria-label]="'Nouveau paramètre de ' + t.label" maxlength="80" [value]="newParam()" (input)="newParam.set(value($event))" />
                    <input class="adm-input ref-tiny" placeholder="unité" [attr.aria-label]="'Unité du nouveau paramètre de ' + t.label" maxlength="20" [value]="newUnit()" (input)="newUnit.set(value($event))" />
                    <button type="button" class="btn btn--outline btn--sm" [disabled]="!newParam().trim() || busy()" (click)="addParam(t)">Ajouter le paramètre</button>
                  </div>
                }
              </div>
            }
          </section>
        } @empty { <p class="bl-empty adm-muted">Aucun examen.</p> }

        @if (canCreate()) {
          <section class="panel" aria-label="Nouvel examen">
            <strong>Ajouter un examen au catalogue</strong>
            @if (d.free_tariffs.length) {
              <div class="ref-add">
                <select class="adm-input" aria-label="Tarif de l’examen" [value]="tariff()" (change)="tariff.set(+value($event))">
                  <option value="0">Tarif d’analyse…</option>@for (f of d.free_tariffs; track f.id) { <option [value]="f.id">{{ f.label }} ({{ f.code }})</option> }
                </select>
                <input class="adm-input ref-short" placeholder="Tube" aria-label="Tube du nouvel examen" maxlength="60" [value]="tube()" (input)="tube.set(value($event))" />
                <input type="color" class="ref-color" aria-label="Couleur du tube du nouvel examen" [value]="color()" (input)="color.set(value($event))" />
                <input class="adm-input" placeholder="Premier paramètre" aria-label="Premier paramètre du nouvel examen" maxlength="80" [value]="firstParam()" (input)="firstParam.set(value($event))" />
                <input class="adm-input ref-tiny" placeholder="unité" aria-label="Unité du premier paramètre" maxlength="20" [value]="firstUnit()" (input)="firstUnit.set(value($event))" />
                <button type="button" class="btn btn--primary btn--sm" [disabled]="!tariff() || !tube().trim() || !firstParam().trim() || busy()" (click)="addTest()">Ajouter l’examen</button>
              </div>
            } @else { <p class="adm-muted">Tous les tarifs d’analyse ont déjà leur examen. Créez d’abord le tarif (catégorie « Analyse ») dans Référentiels → Finances.</p> }
          </section>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RefLabComponent extends RefPage<RefLab> {
  protected readonly api = inject(ReferenceService);
  protected readonly bounds = BOUNDS;
  protected readonly open = signal<number | null>(null);
  protected readonly drafts = signal<Record<number, LabParamBody>>({});
  protected readonly newParam = signal('');
  protected readonly newUnit = signal('');
  protected readonly tariff = signal(0);
  protected readonly tube = signal('');
  protected readonly color = signal('#7B4BB3');
  protected readonly firstParam = signal('');
  protected readonly firstUnit = signal('');

  constructor() {
    super();
    this.load();
  }

  protected fetch() {
    return this.api.lab();
  }

  protected draft(p: RefLabParam): LabParamBody {
    return this.drafts()[p.id] ?? { label: p.label, unit: p.unit, ref_f: p.ref_f, ref_m: p.ref_m, ref_c: p.ref_c, crit: p.crit };
  }

  protected dirty(p: RefLabParam): boolean {
    return !!this.drafts()[p.id] && JSON.stringify(this.drafts()[p.id]) !== JSON.stringify({ label: p.label, unit: p.unit, ref_f: p.ref_f, ref_m: p.ref_m, ref_c: p.ref_c, crit: p.crit });
  }

  protected edit(p: RefLabParam, patch: Partial<LabParamBody>): void {
    this.drafts.update((d) => ({ ...d, [p.id]: { ...this.draft(p), ...patch } }));
  }

  protected shown(p: RefLabParam, key: BoundKey, i: 0 | 1): string {
    const v = this.draft(p)[key][i];

    return v === null ? '' : String(v);
  }

  protected bound(p: RefLabParam, key: BoundKey, i: 0 | 1, text: string): void {
    const n = text.trim() === '' ? null : Number(text.replace(',', '.'));
    const pair: Bounds = [...this.draft(p)[key]] as Bounds;
    pair[i] = n !== null && Number.isFinite(n) ? n : null;
    this.edit(p, { [key]: pair });
  }

  protected save(p: RefLabParam): void {
    this.act(this.api.updateLabParameter(p.id, this.draft(p)), 'Paramètre enregistré (tracé). Les résultats déjà saisis gardent leurs références.', () => this.drafts.update(({ [p.id]: _gone, ...rest }) => rest));
  }

  protected addParam(t: RefLabTest): void {
    const none: Bounds = [null, null];
    this.act(this.api.addLabParameter(t.id, { label: this.newParam().trim(), unit: this.newUnit().trim(), ref_f: none, ref_m: none, ref_c: none, crit: none }), 'Paramètre ajouté (tracé).', () => { this.newParam.set(''); this.newUnit.set(''); });
  }

  protected addTest(): void {
    const none: Bounds = [null, null];
    this.act(
      this.api.addLabTest({ tariff_id: this.tariff(), tube_label: this.tube().trim(), tube_color: this.color(), parameter: { label: this.firstParam().trim(), unit: this.firstUnit().trim(), ref_f: none, ref_m: none, ref_c: none, crit: none } }),
      'Examen ajouté au catalogue (tracé).',
      () => { this.tariff.set(0); this.tube.set(''); this.firstParam.set(''); this.firstUnit.set(''); },
    );
  }
}
