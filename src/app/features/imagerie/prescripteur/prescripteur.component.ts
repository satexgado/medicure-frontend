import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { openBlob } from '../../../core/utils/download.util';
import { errorText } from '../../../core/utils/http-error.util';
import { IMAGING_TONE, PatientHit, PrescriberRow } from '../data/imaging.model';
import { ImagingService } from '../data/imaging.service';

/** Vue du prescripteur : l'onglet Imagerie du dossier d'un patient. Un statut seul tant que le compte rendu n'est pas validé ; ensuite la conclusion, le compte rendu et les images. */
@Component({
  selector: 'app-img-prescripteur',
  imports: [RouterLink],
  template: `
    <div class="page">
      <div class="page__head"><div><span class="page__eyebrow">Dossier patient · onglet Imagerie</span><h1 class="page__title">Vue prescripteur</h1></div></div>
      <div class="hp-field">
        <span>Patient</span>
        @if (patient(); as p) { <div class="hp-picked"><span><strong>{{ p.name }}</strong><small class="adm-muted"> {{ p.code }}</small></span><button type="button" class="btn btn--ghost" (click)="clear()">Changer</button></div> }
        @else {
          <input class="adm-input" type="search" placeholder="Nom, prénom ou identifiant" aria-label="Rechercher le patient" (input)="find($any($event.target).value)" />
          @for (f of found(); track f.code) { <button type="button" class="hp-pat" (click)="choose(f)"><strong>{{ f.name }}</strong><small class="adm-muted">{{ f.age ?? '?' }} ans · {{ f.code }}</small></button> }
        }
      </div>
      @if (patient()) {
        <section class="bl-stack" aria-label="Examens d'imagerie">
          @for (x of rows(); track x.id) {
            <article class="panel img-presc" [class.img-presc--urgent]="x.urgent">
              <div class="img-presc__top"><strong>{{ x.exam }}</strong><span class="img-status" [style.background]="tone[x.status].bg" [style.color]="tone[x.status].fg">{{ x.status }}</span></div>
              <span class="adm-muted">{{ x.meta }}</span>
              @if (x.conclusion) { <span><b>Conclusion :</b> {{ x.conclusion }}</span> } @else { <span class="adm-muted">Compte rendu en attente de validation.</span> }
              @if (x.validated) {
                <div class="img-presc__links">
                  <button type="button" class="btn btn--outline" (click)="read(x.id)">Lire le compte rendu</button>
                  @if (x.image_count) { <a class="btn btn--outline" [routerLink]="['/imagerie/compte-rendu', x.id]">Voir les images ({{ x.image_count }})</a> }
                  <small class="adm-muted">Validé par {{ x.validated.by }} le {{ x.validated.at }}</small>
                </div>
              }
            </article>
          } @empty { <p class="adm-muted">Aucun examen d'imagerie pour ce patient.</p> }
        </section>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrescripteurComponent {
  private readonly api = inject(ImagingService);
  private readonly toast = inject(ToastService);

  protected readonly tone = IMAGING_TONE;
  protected readonly patient = signal<PatientHit | null>(null);
  protected readonly found = signal<PatientHit[]>([]);
  protected readonly rows = signal<PrescriberRow[]>([]);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected find(q: string): void {
    clearTimeout(this.timer);
    if (q.trim().length < 2) {
      this.found.set([]);
      return;
    }
    this.timer = setTimeout(() => this.api.patients(q).subscribe((r) => this.found.set(r)), 250);
  }

  protected choose(p: PatientHit): void {
    this.patient.set(p);
    this.found.set([]);
    this.rows.set([]);
    this.api.forPatient(p.code).subscribe({ next: (r) => this.rows.set(r), error: (e) => this.toast.error(errorText(e)) });
  }

  protected clear(): void {
    this.patient.set(null);
    this.rows.set([]);
  }

  protected read(id: number): void {
    this.api.pdf(id).subscribe({ next: (b) => openBlob(b), error: (e) => this.toast.error(errorText(e, "Le compte rendu n'a pas pu être ouvert.")) });
  }
}
