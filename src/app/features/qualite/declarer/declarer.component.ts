import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { DeclareResult, GRAVITY_TONE, Gravity, QualityOptions, TYPE_ICON } from '../data/quality.model';
import { QualityService } from '../data/quality.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Déclaration : quatre choix et une phrase, ouverte à tout le personnel (téléphone ou poste). Anonyme : le serveur ne conserve ni nom, ni compte, ni poste. */
@Component({
  imports: [IconComponent],
  selector: 'app-qlt-declarer',
  template: `
    <div class="page qlt-page">
      <div class="qlt-intro"><div><strong class="bl-h2">Déclarer en moins d'une minute</strong><span class="adm-muted">Ouvert à tout le personnel, depuis le téléphone ou un poste. Quatre choix et une phrase suffisent.</span></div><span class="qlt-timer" role="timer" [attr.aria-label]="'Temps écoulé ' + elapsed()">{{ elapsed() }}</span></div>

      <div class="qlt-phone">
        <div class="qlt-phone__head"><span class="adm-muted">Medicure · Qualité</span><strong>Signaler un incident</strong></div>
        @if (!result()) {
          <form class="bl-stack" (submit)="$event.preventDefault(); send()">
            <strong>1 · Type</strong>
            <div class="qlt-types">@for (t of options()?.types; track t) { <button type="button" class="qlt-type" [class.qlt-type--on]="type() === t" [attr.aria-pressed]="type() === t" (click)="type.set(t)"><mc-icon [name]="icon(t)" aria-hidden="true"></mc-icon>{{ t }}</button> }</div>
            <strong>2 · Gravité</strong>
            <div class="chips">@for (g of options()?.gravities; track g) { <button type="button" class="chip" [style.background]="gravity() === g ? tone[g].bg : null" [style.color]="gravity() === g ? tone[g].fg : null" [style.border-color]="gravity() === g ? tone[g].fg : null" [attr.aria-pressed]="gravity() === g" (click)="gravity.set(g)">{{ g }}</button> }</div>
            <strong>3 · Service</strong>
            <div class="chips">@for (s of options()?.services; track s) { <button type="button" class="chip chip--sm" [class.chip--on]="service() === s" [attr.aria-pressed]="service() === s" (click)="service.set(s)">{{ s }}</button> }</div>
            <strong>4 · Que s'est-il passé ?</strong>
            <textarea class="adm-input" rows="3" placeholder="Une phrase suffit" aria-label="Description de l'incident" [value]="description()" (input)="description.set($any($event.target).value)"></textarea>
            <small class="adm-muted">Ne mentionnez aucun nom de patient : décrivez les faits.</small>
            <button type="button" class="bl-check" [class.bl-check--on]="anonymous()" [attr.aria-pressed]="anonymous()" (click)="anonymous.set(!anonymous())">
              <mc-icon [name]="anonymous() ? 'check_box' : 'check_box_outline_blank'" class="bl-check__icon" aria-hidden="true"></mc-icon>
              <span class="bl-check__txt"><strong>Déclarer anonymement</strong><span class="adm-muted">Votre nom, votre compte et votre poste ne sont conservés nulle part.</span></span></button>
            <button type="submit" class="btn btn--primary btn--lg" [class.btn--off]="!ok()" [disabled]="!ok() || busy()">Envoyer</button>
          </form>
        } @else if (result(); as r) {
          <div class="qlt-sent" role="status"><span class="qlt-sent__icon"><mc-icon name="check" aria-hidden="true"></mc-icon></span><strong class="bl-h2">Merci, c'est envoyé</strong>
            <span class="adm-muted">{{ r.message }}</span><span class="adm-muted">Référence : {{ r.code }}</span>
            <button type="button" class="btn btn--outline btn--lg" (click)="again()">Nouvelle déclaration</button></div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeclarerComponent {
  private readonly api = inject(QualityService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly tone = GRAVITY_TONE;
  protected readonly options = signal<QualityOptions | null>(null);
  protected readonly type = signal<string | null>(null);
  protected readonly gravity = signal<Gravity | null>(null);
  protected readonly service = signal<string | null>(null);
  protected readonly description = signal('');
  protected readonly anonymous = signal(false);
  protected readonly busy = signal(false);
  protected readonly result = signal<DeclareResult | null>(null);
  private readonly seconds = signal(0);
  protected readonly ok = computed(() => !!this.type() && !!this.gravity() && !!this.service() && this.description().trim().length >= 5);
  protected readonly elapsed = computed(() => (this.result() ? 'Envoyé' : `00:${String(Math.min(this.seconds(), 59)).padStart(2, '0')}${this.seconds() >= 60 ? '+' : ''}`));

  constructor() {
    this.api.options().subscribe((o) => this.options.set(o));
    const timer = setInterval(() => !this.result() && this.seconds.update((s) => s + 1), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }

  protected icon(type: string): string {
    return TYPE_ICON[type] ?? 'report';
  }

  protected send(): void {
    if (!this.ok() || this.busy()) return;
    this.busy.set(true);
    this.api.declare({ type: this.type()!, gravity: this.gravity()!, service: this.service()!, description: this.description().trim(), anonymous: this.anonymous() }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.result.set(r);
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }

  protected again(): void {
    this.result.set(null);
    this.type.set(null);
    this.gravity.set(null);
    this.service.set(null);
    this.description.set('');
    this.anonymous.set(false);
    this.seconds.set(0);
  }
}
