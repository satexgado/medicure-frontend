import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MaternityService } from '../data/maternity.service';
import { DossierState } from './dossier-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

function nowParts(): { day: string; time: string } {
  const d = new Date();
  return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` };
}

/** Accouchement : mode, délivrance, complications, sexe, heure et équipe ; l'enregistrement crée le dossier du nouveau-né lié à la mère. Une césarienne suit l'intervention du bloc. */
@Component({
  selector: 'app-mat-accouchement',
  template: `
    @if (file(); as f) {
      @if (f.birth; as b) {
        <section class="panel bl-stack" aria-label="Accouchement enregistré">
          <h1 class="bl-h2">Accouchement</h1>
          <div class="bl-note bl-note--ok" role="status"><mc-icon name="link" aria-hidden="true"></mc-icon>Dossier {{ f.baby?.code }} créé et lié à la mère. @if (f.baby) { <a [routerLink]="['/medecin/patient', f.baby.code]">Ouvrir le dossier du bébé</a> } <small class="adm-muted">Lisible par l'équipe de la maternité jusqu'à la sortie.</small></div>
          <div class="mat-recap">
            <span class="adm-muted">Mode</span><strong>{{ b.mode }}</strong><span class="adm-muted">Date et heure</span><strong>{{ b.date }} à {{ b.time }}</strong>
            <span class="adm-muted">Délivrance</span><strong>{{ b.delivery }}</strong><span class="adm-muted">Complications</span><strong>{{ b.complication }}</strong>
            <span class="adm-muted">Enfant</span><strong>{{ b.sex_label }}</strong><span class="adm-muted">Intervenants</span><strong>{{ b.team }}</strong>
            @if (b.surgery) { <span class="adm-muted">Bloc opératoire</span><strong>{{ b.surgery.label }} · {{ b.surgery.code }}</strong> }
          </div>
        </section>
      } @else if (!f.labor) {
        <div class="bl-note bl-note--warn" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>L'accouchement se déclare depuis la salle de naissance : admettez d'abord la patiente.</div>
      } @else if (state.canCreate()) {
        <section class="bl-stack mat-birth" aria-label="Enregistrer l'accouchement">
          <h1 class="bl-h2">Accouchement</h1>
          @for (g of groups(); track g.key) {
            <div class="hp-field"><span>{{ g.label }}</span><div class="chips">@for (o of g.options; track o.value) { <button type="button" class="chip" [class.chip--on]="form()[g.key] === o.value" [attr.aria-pressed]="form()[g.key] === o.value" (click)="edit(g.key, o.value)">{{ o.label }}</button> }</div></div>
          }
          @if (form().mode === state.options()?.cesarean_mode) { <div class="bl-note" role="status"><mc-icon name="info" aria-hidden="true"></mc-icon>Une césarienne doit être programmée au bloc opératoire pour cette patiente ; elle y est reliée.</div> }
          <div class="mat-two">
            <label class="adm-field"><span>Heure de naissance</span><input class="adm-input" type="time" [value]="form().time" (change)="edit('time', $any($event.target).value)" /></label>
            <label class="adm-field"><span>Intervenants</span><input class="adm-input" placeholder="Ex. N. Tangara (SF), Dr Sow" [value]="form().team" (input)="edit('team', $any($event.target).value)" /></label>
          </div>
          <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!ok()" [disabled]="!ok() || state.busy()" (click)="register()"><mc-icon name="child_care" aria-hidden="true"></mc-icon>Enregistrer et créer le dossier du nouveau-né</button>
        </section>
      }
    }
  `,
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccouchementComponent {
  protected readonly state = inject(DossierState);
  private readonly api = inject(MaternityService);
  private readonly router = inject(Router);

  protected readonly file = this.state.file;
  protected readonly form = signal<Record<'mode' | 'delivery' | 'complication' | 'sex' | 'time' | 'team', string>>({ mode: 'Voie basse', delivery: 'Complète', complication: 'Aucune', sex: 'F', time: nowParts().time, team: '' });
  protected readonly ok = computed(() => this.form().team.trim().length >= 3 && /^\d{2}:\d{2}$/.test(this.form().time));
  protected readonly groups = computed(() => {
    const o = this.state.options();
    if (!o) return [];
    const plain = (xs: string[]) => xs.map((x) => ({ value: x, label: x }));
    return [
      { key: 'mode' as const, label: 'Mode', options: plain(o.birth_modes) },
      { key: 'delivery' as const, label: 'Délivrance', options: plain(o.deliveries) },
      { key: 'complication' as const, label: 'Complications', options: plain(o.complications) },
      { key: 'sex' as const, label: "Sexe de l'enfant", options: Object.entries(o.sexes).map(([value, label]) => ({ value, label })) },
    ];
  });

  protected edit(key: 'mode' | 'delivery' | 'complication' | 'sex' | 'time' | 'team', value: string): void {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  protected register(): void {
    if (!this.ok()) return;
    const f = this.form();
    this.state.run(
      (id) => this.api.registerBirth(id, { mode: f.mode, delivery: f.delivery, complication: f.complication, born_at: `${nowParts().day} ${f.time}`, team: f.team.trim(), baby_sex: f.sex }),
      'Accouchement enregistré : dossier du nouveau-né créé et lié à la mère.',
      (file) => void this.router.navigate(['/maternite/dossier', file.id, 'nouveau-ne']),
    );
  }
}
