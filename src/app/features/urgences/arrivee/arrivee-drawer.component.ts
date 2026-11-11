import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, output, signal } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { ErMatch, ErOptions, ErVisitView, Registration } from '../data/er.model';
import { ErService } from '../data/er.service';

/**
 * Tiroir « Nouvelle arrivée » du tableau des urgences : l'arrivée ne quitte plus le tableau. Aucun champ obligatoire (l'identité se complète
 * plus tard). Avec « Identité connue », la recherche propose les dossiers existants AVANT d'en créer un (évite les doublons) : un dossier choisi
 * rattache le passage d'emblée et apporte ses allergies à la visite. « Enregistrer et trier » ouvre la visite sur le triage ; « Enregistrer
 * seulement » laisse le patient dans « À trier » sur le tableau.
 */
@Component({
  selector: 'app-er-arrival-drawer',
  imports: [IconComponent],
  template: `
    <div class="ad-backdrop" (click)="closed.emit()"></div>
    <aside class="ad" role="dialog" aria-modal="true" aria-label="Nouvelle arrivée">
      <header class="ad__head">
        <div class="ad__title"><strong>Nouvelle arrivée</strong><span>Arrivée à {{ now }}@if (by()) { · enregistrée par {{ by() }} }</span></div>
        <button type="button" class="icon-btn" aria-label="Fermer" (click)="closed.emit()"><mc-icon name="close" aria-hidden="true"></mc-icon></button>
      </header>

      <div class="ad__body">
        <div class="er-info"><mc-icon name="bolt" aria-hidden="true"></mc-icon>Aucun champ obligatoire : l'identité peut être complétée plus tard.</div>

        <div class="segmented" role="group" aria-label="Identité">
          <button type="button" [class.segmented--on]="!known()" (click)="known.set(false)">Identité inconnue</button>
          <button type="button" [class.segmented--on]="known()" (click)="known.set(true)">Identité connue</button>
        </div>

        @if (known()) {
          <label class="er-field"><span>Nom et prénom</span>
            <input class="er-input" placeholder="Ex. KONÉ Adama" [value]="form().name ?? ''" (input)="setName($any($event.target).value)" /></label>
          @if (matches().length) {
            <div class="ad__matches" role="group" aria-label="Dossiers existants">
              <span class="ad__hint">Déjà connu à la polyclinique ? Choisir évite un doublon</span>
              @for (m of matches(); track m.code) {
                <button type="button" class="ad__match" [class.ad__match--on]="picked()?.code === m.code" [attr.aria-pressed]="picked()?.code === m.code" (click)="pick(m)">
                  <mc-icon [name]="picked()?.code === m.code ? 'check_circle' : 'radio_button_unchecked'" aria-hidden="true"></mc-icon>
                  <span class="ad__match__txt"><strong>{{ m.name }}</strong><small class="mono">{{ m.code }} · {{ m.age ?? '?' }} ans · {{ m.sex === 'F' ? 'F' : m.sex === 'M' ? 'H' : '?' }}</small></span>
                  @if (m.has_allergy) { <span class="status status--danger">Allergie</span> }
                </button>
              }
              <button type="button" class="ad__match" [class.ad__match--on]="!picked()" [attr.aria-pressed]="!picked()" (click)="picked.set(null)">
                <mc-icon [name]="!picked() ? 'check_circle' : 'add'" aria-hidden="true"></mc-icon>
                <span class="ad__match__txt"><strong>Nouveau dossier « {{ form().name }} »</strong><small>Aucun de ces dossiers</small></span>
              </button>
            </div>
          }
        }

        @if (options(); as o) {
          @if (!picked()) {
            <div class="er-field"><span>Sexe</span>
              <div class="er-grid er-grid--2">@for (s of sexes(o); track s.code) { <button type="button" class="er-pick" [class.er-pick--on]="form().sex === s.code" [attr.aria-pressed]="form().sex === s.code" (click)="choose('sex', s.code)">{{ s.label }}</button> }</div></div>
            <div class="er-field"><span>Âge estimé</span>
              <div class="er-grid er-grid--3">@for (a of o.age_labels; track a) { <button type="button" class="er-pick" [class.er-pick--on]="form().age_label === a" [attr.aria-pressed]="form().age_label === a" (click)="choose('age_label', a)">{{ a }}</button> }</div></div>
          }
          <div class="er-field"><span>Motif</span>
            <div class="er-grid er-grid--3">@for (m of o.motifs; track m) { <button type="button" class="er-pick" [class.er-pick--on]="form().motif === m" [attr.aria-pressed]="form().motif === m" (click)="choose('motif', m)">{{ m }}</button> }</div></div>
          <div class="er-field"><span>Mode d'arrivée</span>
            <div class="er-grid er-grid--3">@for (m of o.arrival_modes; track m) { <button type="button" class="er-pick" [class.er-pick--on]="form().arrival_mode === m" [attr.aria-pressed]="form().arrival_mode === m" (click)="choose('arrival_mode', m)">{{ m }}</button> }</div></div>
        }
      </div>

      <footer class="ad__foot">
        <button type="button" class="er-big" [disabled]="busy()" (click)="save(true)">Enregistrer et trier</button>
        <button type="button" class="btn btn--secondary btn--lg" [disabled]="busy()" (click)="save(false)">Enregistrer seulement</button>
      </footer>
    </aside>
  `,
  styles: `
    .ad-backdrop { position: fixed; inset: 0; z-index: var(--z-drawer-backdrop); background: rgb(0 0 0 / 0.4); }
    .ad { position: fixed; top: 0; right: 0; bottom: 0; z-index: var(--z-drawer); width: min(560px, 100vw); display: flex; flex-direction: column; background: var(--color-surface); box-shadow: var(--shadow-lg); }
    .ad__head { display: flex; align-items: center; justify-content: space-between; gap: var(--space-3); padding: var(--space-4) var(--space-5); border-bottom: 1px solid var(--color-border); }
    .ad__title { display: flex; flex-direction: column; }
    .ad__title strong { font-size: var(--text-lg); }
    .ad__title span { color: var(--color-text-secondary); font-size: var(--text-sm); }
    .ad__body { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: var(--space-4); padding: var(--space-5); }
    .ad__foot { display: flex; flex-direction: column; gap: var(--space-2); padding: var(--space-4) var(--space-5); border-top: 1px solid var(--color-border); }
    .ad__matches { display: flex; flex-direction: column; border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; }
    .ad__hint { padding: var(--space-2) var(--space-3); background: var(--color-surface-2); color: var(--color-text-tertiary); font-size: var(--text-xs); font-weight: var(--font-weight-semibold); }
    .ad__match { display: flex; align-items: center; gap: var(--space-3); padding: var(--space-3); border: 0; border-top: 1px solid var(--color-border); background: var(--color-surface); color: inherit; font: inherit; text-align: left; cursor: pointer; }
    .ad__match--on { background: var(--color-accent-tint); }
    .ad__match__txt { flex: 1; display: flex; flex-direction: column; }
    .ad__match__txt small { color: var(--color-text-secondary); }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArriveeDrawerComponent {
  /** Fermé sans enregistrer. */
  readonly closed = output<void>();
  /** Arrivée enregistrée ; `triage` = ouvrir la visite sur le triage. */
  readonly saved = output<{ visit: ErVisitView; triage: boolean }>();

  private readonly api = inject(ErService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected readonly now = new Date().toTimeString().slice(0, 5);
  protected readonly by = computed(() => this.auth.user()?.name ?? '');
  protected readonly options = signal<ErOptions | null>(null);
  protected readonly known = signal(false);
  protected readonly form = signal<Registration>({});
  protected readonly matches = signal<ErMatch[]>([]);
  protected readonly picked = signal<ErMatch | null>(null);
  protected readonly busy = signal(false);

  constructor() {
    this.api.options().subscribe({ next: (o) => this.options.set(o), error: () => undefined });
    // Le focus entre dans le tiroir ; Échap le ferme.
    queueMicrotask(() => this.host.nativeElement.querySelector<HTMLElement>('.icon-btn')?.focus());
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') this.closed.emit();
    };
    document.addEventListener('keydown', onKey);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', onKey);
      clearTimeout(this.timer);
    });
  }

  protected sexes(o: ErOptions): { code: string; label: string }[] {
    return Object.entries(o.sexes).map(([code, label]) => ({ code, label }));
  }

  /** Un second clic sur la même valeur la retire : tout reste facultatif. */
  protected choose(key: keyof Registration, value: string): void {
    this.form.update((f) => ({ ...f, [key]: f[key] === value ? undefined : value }));
  }

  protected pick(m: ErMatch): void {
    this.picked.set(m);
  }

  /** La recherche de dossiers existants démarre dès deux lettres, après une courte pause de saisie. */
  protected setName(value: string): void {
    this.form.update((f) => ({ ...f, name: value }));
    this.picked.set(null);
    clearTimeout(this.timer);
    if (value.trim().length < 2) return this.matches.set([]);
    this.timer = setTimeout(() => this.api.matches(value.trim()).subscribe({ next: (l) => this.matches.set(l), error: () => this.matches.set([]) }), 300);
  }

  protected save(triage: boolean): void {
    if (this.busy()) return;
    this.busy.set(true);
    const f = this.form();
    const body: Registration = this.picked()
      ? { patient: this.picked()!.code, motif: f.motif, arrival_mode: f.arrival_mode }
      : { ...f, name: this.known() ? f.name : undefined };
    this.api.register(body).subscribe({
      next: (visit) => {
        this.busy.set(false);
        this.toast.success(this.picked() ? `Arrivée enregistrée sur le dossier ${this.picked()!.code}.` : 'Arrivée enregistrée.');
        this.saved.emit({ visit, triage });
      },
      error: (e) => {
        this.busy.set(false);
        this.toast.error(errorText(e));
      },
    });
  }
}
