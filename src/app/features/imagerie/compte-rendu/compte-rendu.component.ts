import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { openBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { IMAGING_TONE, ImagingOptions, ImagingRequestView } from '../data/imaging.model';
import { ImagingService } from '../data/imaging.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

/** Compte rendu et images : modèles par appareil, résultats et conclusion, brouillon, validation (figée), images de l'examen. Un compte rendu validé se lit, en PDF aussi. */
@Component({
  selector: 'app-img-compte-rendu',
  imports: [PatientLinkDirective, IconComponent, RouterLink, ConfirmModalComponent],
  template: `
    <div class="page page--wide">
      <a class="bl-back" routerLink="/imagerie/demandes"><mc-icon name="arrow_back" aria-hidden="true"></mc-icon>Demandes</a>
      @if (req(); as r) {
        <header class="bl-head">
          <div class="bl-head__id"><strong class="bl-head__name" [mcPatient]="r.patient_code">{{ r.patient }}</strong><span class="adm-muted">{{ r.sub }}</span></div>
          <div class="bl-head__what"><span>{{ r.exam }} · {{ r.prescriber ?? '—' }}</span><small class="adm-muted">{{ r.slot }} · {{ r.device_name }}</small></div>
          <span class="img-status" [style.background]="tone[r.status].bg" [style.color]="tone[r.status].fg">{{ r.status }}</span>
        </header>
        <div class="bl-two">
          <section class="bl-stack" aria-label="Compte rendu">
            @if (r.validated; as v) {
              <div class="bl-note bl-note--ok" role="status"><mc-icon name="verified" aria-hidden="true"></mc-icon>Validé par {{ v.by }} le {{ v.at }}@if (r.corrected_at) { , corrigé le {{ r.corrected_at }} }. Une correction exige un motif et l'ancienne version est conservée.</div>
              @for (c of r.corrections; track c.at) {
                <details class="bl-note"><summary>Version précédente · corrigée par {{ c.by }} le {{ c.at }} ({{ c.reason }})</summary><p class="bl-text">{{ c.previous_findings }}</p><p><strong>{{ c.previous_conclusion }}</strong></p></details>
              }
            } @else if (editable()) {
              <div class="bl-models"><span class="adm-muted">Modèle</span>
                @for (m of models(); track m.name) { <button type="button" class="chip chip--sm" [class.chip--on]="model() === m.name" (click)="applyModel(m.name)">{{ m.name }}</button> }</div>
            } @else if (r.report === null) {
              <div class="bl-note" role="status"><mc-icon name="lock" aria-hidden="true"></mc-icon>Le compte rendu n'est lisible qu'une fois validé.</div>
            }
            @if (r.report) {
              <label class="adm-field"><span>Résultats</span><textarea class="adm-input bl-text" rows="9" [value]="findings()" [disabled]="!editable() && !correcting()" (input)="findings.set($any($event.target).value)"></textarea></label>
              <label class="adm-field"><span>Conclusion</span><textarea class="adm-input" rows="3" [value]="conclusion()" [disabled]="!editable() && !correcting()" (input)="conclusion.set($any($event.target).value)"></textarea></label>
            }
            <div class="bl-row-end">
              @if (r.validated && canValidate() && !correcting()) { <button type="button" class="btn btn--secondary btn--lg" [disabled]="busy()" (click)="correcting.set(true)"><mc-icon name="edit_note" aria-hidden="true"></mc-icon>Corriger</button> }
              @if (correcting()) {
                <button type="button" class="btn btn--ghost btn--lg" [disabled]="busy()" (click)="cancelCorrection()">Abandonner</button>
                <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!complete()" [disabled]="!complete() || busy()" (click)="askReason.set(true)">Enregistrer la correction</button>
              }
              @if (r.validated) { <button type="button" class="btn btn--outline btn--lg" [disabled]="busy()" (click)="pdf()"><mc-icon name="picture_as_pdf" aria-hidden="true"></mc-icon>Compte rendu en PDF</button> }
              @if (editable()) {
                <button type="button" class="btn btn--outline btn--lg" [disabled]="busy()" (click)="save()">Enregistrer le brouillon</button>
                @if (canValidate()) { <button type="button" class="btn btn--primary btn--lg" [class.btn--off]="!complete()" [disabled]="!complete() || busy()" (click)="confirming.set(true)">Valider le compte rendu</button> }
              }
            </div>
          </section>

          <section class="panel bl-stack" aria-label="Images de l'examen">
            <strong class="bl-h2">Images de l'examen · {{ r.image_count ?? 0 }}</strong>
            @if (r.images.length) {
              <div class="img-thumbs">
                @for (i of r.images; track i.id) {
                  <figure class="img-thumb"><a [href]="url(i.id)" target="_blank" rel="noopener"><img [src]="url(i.id)" [alt]="'Image ' + i.name" loading="lazy" /></a>
                    <figcaption>{{ i.name }}@if (editable()) { <button type="button" class="img-del" [attr.aria-label]="'Retirer ' + i.name" (click)="remove(i.id)"><mc-icon name="close" aria-hidden="true"></mc-icon></button> }</figcaption></figure>
                }
              </div>
            } @else if (r.report !== null || r.status === 'Validé') { <span class="adm-muted">Aucune image versée.</span> }
            @else { <span class="adm-muted">Les images sont visibles une fois le compte rendu validé.</span> }
            @if (editable()) {
              <input #file type="file" multiple accept="image/jpeg,image/png" class="ac-file" aria-label="Verser des images" (change)="upload($any($event.target))" />
              <button type="button" class="btn btn--outline" [disabled]="busy()" (click)="file.click()"><mc-icon name="add_photo_alternate" aria-hidden="true"></mc-icon>Verser des images (JPEG, PNG)</button>
            }
            <div class="hp-field"><span class="adm-muted">Renseignements cliniques</span><span>{{ r.clinical ?? '—' }}</span></div>
          </section>
        </div>
      }
    </div>
    @if (askReason()) {
      <app-confirm-modal title="Corriger le compte rendu" confirmLabel="Enregistrer la correction" [busy]="reason().trim().length < 5 || busy()" (confirmed)="saveCorrection()" (cancelled)="askReason.set(false)">
        <label class="adm-field"><span>Motif de la correction (obligatoire)</span><input class="adm-input" [value]="reason()" (input)="reason.set($any($event.target).value)" /></label>
        <small class="adm-muted">L'ancienne version reste consultable ; le prescripteur voit la version corrigée.</small>
      </app-confirm-modal>
    }
    @if (confirming()) {
      <app-confirm-modal title="Valider ce compte rendu ?" confirmLabel="Valider" [busy]="busy()" (confirmed)="validate()" (cancelled)="confirming.set(false)">
        Une fois validé, il devient lisible par le médecin prescripteur et ne se modifie plus.
      </app-confirm-modal>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompteRenduComponent {
  /** Identifiant de la demande (paramètre de route). */
  readonly id = input.required<string>();

  private readonly api = inject(ImagingService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly tone = IMAGING_TONE;
  protected readonly req = signal<ImagingRequestView | null>(null);
  protected readonly options = signal<ImagingOptions | null>(null);
  protected readonly findings = signal('');
  protected readonly conclusion = signal('');
  protected readonly model = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);
  protected readonly correcting = signal(false);
  protected readonly askReason = signal(false);
  protected readonly reason = signal('');
  protected readonly canValidate = computed(() => this.auth.hasPermission(Permission.ImagerieValider));
  protected readonly editable = computed(() => {
    const r = this.req();
    return !!r && this.auth.hasPermission(Permission.ImagerieModifier) && ['Réalisé', 'Compte rendu en cours'].includes(r.status);
  });
  protected readonly models = computed(() => (this.options()?.report_models ?? []).filter((m) => m.device === this.req()?.device));
  protected readonly complete = computed(() => this.findings().trim().length >= 20 && this.conclusion().trim().length >= 5);

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    effect(() => {
      this.load(Number(this.id()), true);
    });
  }

  private load(id: number, fill: boolean): void {
    this.api.show(id).subscribe({
      next: (r) => this.set(r, fill),
      error: () => void this.router.navigate(['/imagerie/demandes']),
    });
  }

  /** Remplit les champs depuis le serveur (au chargement) ou ne touche qu'aux images (pour ne pas écraser une saisie en cours). */
  private set(r: ImagingRequestView, fill: boolean): void {
    this.req.set(r);
    if (fill) {
      this.findings.set(r.report?.findings ?? '');
      this.conclusion.set(r.report?.conclusion ?? '');
      this.model.set(r.report?.model ?? null);
    }
  }

  protected url(id: number): string {
    return this.api.imageUrl(id);
  }

  protected applyModel(name: string): void {
    const m = this.models().find((x) => x.name === name);
    if (!m) return;
    this.model.set(name);
    this.findings.set(m.findings);
    this.conclusion.set(m.conclusion);
  }

  private run<T extends ImagingRequestView>(call: ReturnType<ImagingService['show']>, success: string | null, fill: boolean, done?: (r: T) => void): void {
    this.busy.set(true);
    call.subscribe({
      next: (r) => {
        this.busy.set(false);
        this.set(r, fill);
        if (success) this.toast.success(success);
        done?.(r as T);
      },
      error: (e) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected save(): void {
    this.run(this.api.saveReport(Number(this.id()), this.model(), this.findings(), this.conclusion()), 'Brouillon enregistré.', false);
  }

  protected cancelCorrection(): void {
    const r = this.req();
    this.correcting.set(false);
    this.findings.set(r?.report?.findings ?? '');
    this.conclusion.set(r?.report?.conclusion ?? '');
  }

  protected saveCorrection(): void {
    if (this.reason().trim().length < 5 || this.busy()) return;
    this.run(this.api.correct(Number(this.id()), this.findings(), this.conclusion(), this.reason().trim()), 'Correction enregistrée : l\'ancienne version est conservée.', true, () => {
      this.askReason.set(false);
      this.correcting.set(false);
      this.reason.set('');
    });
  }

  protected validate(): void {
    const id = Number(this.id());
    this.busy.set(true);
    this.api.saveReport(id, this.model(), this.findings(), this.conclusion()).subscribe({
      next: () => {
        this.busy.set(false);
        this.run(this.api.validate(id), `Compte rendu validé. Disponible pour ${this.req()?.prescriber ?? 'le prescripteur'} dans le dossier.`, true, () => this.confirming.set(false));
      },
      error: (e) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected upload(input: HTMLInputElement): void {
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    this.run(this.api.addImages(Number(this.id()), files), `${files.length} image(s) versée(s).`, false);
  }

  protected remove(imageId: number): void {
    this.run(this.api.deleteImage(imageId), 'Image retirée.', false);
  }

  protected pdf(): void {
    this.busy.set(true);
    this.api.pdf(Number(this.id())).subscribe({
      next: (blob) => {
        this.busy.set(false);
        openBlob(blob);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e, "Le PDF n'a pas pu être généré."));
      },
    });
  }
}
