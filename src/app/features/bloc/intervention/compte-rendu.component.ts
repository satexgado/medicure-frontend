import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { switchMap } from 'rxjs';
import { openBlob } from '../../../core/utils/download.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { fcfa } from '../../caisse/data/cash.util';
import { BlocOptions } from '../data/bloc.model';
import { BlocService } from '../data/bloc.service';
import { SurgeryState } from './surgery-state';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Compte rendu opératoire (modèles, texte libre, signature qui le verse à la chronologie du dossier) et consommables (sortie du stock du bloc + acte à facturer). */
@Component({
  selector: 'app-bloc-compte-rendu',
  imports: [IconComponent, ConfirmModalComponent],
  template: `
    @if (s(); as op) {
      <div class="bl-two">
        <section class="bl-stack" aria-label="Compte rendu opératoire">
          @if (op.report.signed; as sg) {
            <div class="bl-note bl-note--ok" role="status"><mc-icon name="verified" aria-hidden="true"></mc-icon>Signé par {{ sg.by }} le {{ sg.at }} et versé au dossier. Il ne se modifie plus.</div>
          } @else {
            <div class="bl-models"><span class="adm-muted">Modèle</span>
              @for (m of options()?.report_models; track m.name) { <button type="button" class="chip chip--sm" [class.chip--on]="model() === m.name" [disabled]="!writable()" (click)="applyModel(m.name)">{{ m.name }}</button> }
            </div>
          }
          <textarea class="adm-input bl-text" rows="14" aria-label="Texte du compte rendu" [value]="text()" [disabled]="!writable()" (input)="text.set($any($event.target).value)"></textarea>
          @if (op.report.signed) {
            <div class="bl-row-end"><button type="button" class="btn btn--outline btn--lg" [disabled]="state.busy()" (click)="pdf()"><mc-icon name="picture_as_pdf" aria-hidden="true"></mc-icon>Compte rendu en PDF</button></div>
          }
          @if (writable()) {
            <div class="bl-row-end">
              <button type="button" class="btn btn--outline btn--lg" [disabled]="state.busy()" (click)="save()">Enregistrer</button>
              @if (state.canValidate()) { <button type="button" class="btn btn--primary btn--lg" [disabled]="state.busy()" (click)="sign()">Signer le compte rendu</button> }
            </div>
          } @else if (!op.report.signed) {
            <span class="adm-muted">Le compte rendu se rédige une fois l'intervention commencée.</span>
          }
        </section>

        <section class="panel bl-stack" aria-label="Consommables et dispositifs">
          <h2 class="bl-h2">Consommables et dispositifs</h2>
          @for (l of op.supplies.lines; track l.drug_id) {
            <div class="bl-supply">
              <div class="bl-supply__name"><strong>{{ l.label }}</strong><small class="adm-muted">{{ fcfa(l.price) }} · stock {{ l.stock }}</small></div>
              <button type="button" class="btn btn--outline bl-qty" aria-label="Retirer un {{ l.label }}" [disabled]="!suppliesOpen()" (click)="step(l.drug_id, -1)">−</button>
              <strong class="bl-qty__n">{{ qty(l.drug_id) }}</strong>
              <button type="button" class="btn btn--outline bl-qty" aria-label="Ajouter un {{ l.label }}" [disabled]="!suppliesOpen()" (click)="step(l.drug_id, 1)">+</button>
            </div>
          }
          <div class="bl-total"><span>Total facturé</span><strong>{{ fcfa(total()) }}</strong></div>
          @if (op.supplies.sent_at; as at) {
            <div class="bl-note bl-note--ok" role="status"><mc-icon name="check_circle" aria-hidden="true"></mc-icon>Stock décrémenté et facturé le {{ at }}.</div>
          } @else {
            <button type="button" class="btn btn--primary btn--lg bl-wide" [class.btn--off]="!canSend()" [disabled]="!canSend()" (click)="send()">Décrémenter le stock et facturer</button>
            @if (!suppliesOpen()) { <span class="adm-muted">Les consommables se saisissent une fois l'intervention commencée.</span> }
          }
        </section>
      </div>
    }
    @if (replacing(); as m) {
      <app-confirm-modal title="Remplacer le texte actuel ?" confirmLabel="Remplacer" (confirmed)="replace(m)" (cancelled)="replacing.set(null)">
        Le modèle « {{ m }} » remplacera le texte déjà saisi.
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompteRenduComponent {
  protected readonly state = inject(SurgeryState);
  private readonly api = inject(BlocService);

  protected readonly fcfa = fcfa;

  protected pdf(): void {
    const id = this.s()?.id;
    if (id) this.api.reportPdf(id).subscribe({ next: (b) => openBlob(b) });
  }
  protected readonly s = this.state.surgery;
  protected readonly options = signal<BlocOptions | null>(null);
  protected readonly text = signal('');
  protected readonly model = signal<string | null>(null);
  protected readonly replacing = signal<string | null>(null);
  private readonly quantities = signal<Record<number, number>>({});

  protected readonly writable = computed(() => {
    const op = this.s();
    return !!op && this.state.canEdit() && !op.report.signed && ['En salle', 'Réveil', 'Terminée'].includes(op.status);
  });
  protected readonly suppliesOpen = computed(() => {
    const op = this.s();
    return !!op && this.state.canEdit() && !op.supplies.sent_at && ['En salle', 'Réveil', 'Terminée'].includes(op.status) && !this.state.busy();
  });
  protected readonly total = computed(() => (this.s()?.supplies.lines ?? []).reduce((sum, l) => sum + l.price * this.qty(l.drug_id), 0));
  protected readonly canSend = computed(() => this.suppliesOpen() && this.total() > 0);

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    // Brouillons locaux amorcés une fois par intervention ; les réponses du serveur ne les écrasent pas pendant la saisie.
    let loaded: number | null = null;
    effect(() => {
      const op = this.s();
      if (!op || loaded === op.id) return;
      loaded = op.id;
      this.text.set(op.report.text);
      this.model.set(op.report.model);
      this.quantities.set(Object.fromEntries(op.supplies.lines.map((l) => [l.drug_id, l.quantity])));
    });
  }

  protected qty(id: number): number {
    return this.quantities()[id] ?? 0;
  }

  protected step(id: number, delta: number): void {
    this.quantities.update((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + delta) }));
  }

  protected applyModel(name: string): void {
    const current = this.options()?.report_models.find((m) => m.name === this.model())?.text ?? '';
    if (this.text().trim() !== '' && this.text() !== current) this.replacing.set(name);
    else this.replace(name);
  }

  protected replace(name: string): void {
    this.model.set(name);
    this.text.set(this.options()?.report_models.find((m) => m.name === name)?.text ?? '');
    this.replacing.set(null);
  }

  protected save(): void {
    this.state.run((id) => this.api.saveReport(id, this.model(), this.text()), 'Compte rendu enregistré.');
  }

  protected sign(): void {
    this.state.run((id) => this.api.saveReport(id, this.model(), this.text()).pipe(switchMap(() => this.api.signReport(id))), 'Compte rendu signé et versé au dossier.');
  }

  protected send(): void {
    this.state.run((id) => this.api.saveSupplies(id, this.quantities()).pipe(switchMap(() => this.api.sendSupplies(id))), 'Stock décrémenté et consommables envoyés à la caisse.');
  }
}
