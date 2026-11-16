import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface DisplayCall {
  number: string;
  destination: string;
  at: string;
}
export interface DisplayBoard {
  now: string;
  current: DisplayCall | null;
  recent: DisplayCall[];
}

/** Cadence de l'écran : un appel doit apparaître en quelques secondes. */
export const DISPLAY_REFRESH_MS = 5_000;
/** La clé de l'écran reste sur CET appareil (elle n'ouvre que la liste des numéros appelés). */
export const DISPLAY_KEY_STORAGE = 'medicure.display.key';

/**
 * Écran de la salle d'attente (`/salle`) : le numéro appelé, où aller, et les derniers appels. Jamais un nom.
 * Pas de session : une clé d'écran créée par l'administrateur, donnée une fois dans l'adresse (`/salle#<clé>`), retirée de l'adresse
 * aussitôt et gardée sur l'appareil. Clé absente ou révoquée : « Écran non autorisé ».
 */
@Component({
  selector: 'app-salle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    // ---- Écran de la salle d'attente : lu de loin, toujours sombre (data-theme="dark" sur le conteneur).
    .salle { position: fixed; inset: 0; display: flex; flex-direction: column; gap: 3vh; padding: 4vh 4vw; background: var(--color-bg); color: var(--color-text-primary); overflow: hidden;
      &__head { display: flex; justify-content: space-between; align-items: baseline; gap: var(--space-4); font-size: clamp(18px, 2.4vw, 40px); font-weight: var(--font-weight-bold); }
      &__clock { font-variant-numeric: tabular-nums; color: var(--color-text-secondary); }
      &__current { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1vh; border: 3px solid var(--color-accent); border-radius: var(--radius-lg); background: var(--color-surface); text-align: center; padding: 2vh 2vw; }
      &__current--new { animation: salle-flash 1.2s ease-out 2; }
      &__label { font-size: clamp(16px, 2vw, 34px); color: var(--color-text-secondary); }
      &__number { font-size: clamp(72px, 19vw, 320px); line-height: 1; font-weight: var(--font-weight-extrabold); font-variant-numeric: tabular-nums; color: var(--color-accent); }
      &__dest { font-size: clamp(24px, 4.4vw, 84px); font-weight: var(--font-weight-bold); overflow-wrap: anywhere; }
      &__idle { font-size: clamp(22px, 3.2vw, 56px); color: var(--color-text-secondary); }
      &__recent { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 22vw), 1fr)); gap: 1.5vh 1.5vw; }
      &__row { display: flex; align-items: baseline; gap: 1.2vw; padding: 1.4vh 1.4vw; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); font-size: clamp(16px, 2vw, 36px); }
      &__row strong { font-variant-numeric: tabular-nums; font-weight: var(--font-weight-extrabold); }
      &__row span { flex: 1; min-width: 0; overflow-wrap: anywhere; color: var(--color-text-secondary); }
      &__foot { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); color: var(--color-text-tertiary); font-size: clamp(12px, 1.1vw, 18px); }
      &__sound { min-height: var(--touch-min, 44px); padding: 0 var(--space-3); border: 1px solid var(--color-border); border-radius: var(--radius-md); background: none; color: inherit; font: inherit; cursor: pointer; }
      &__sound:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 2px; }
      &__lost { color: var(--color-warning-text); font-weight: var(--font-weight-bold); }
      &__denied { margin: auto; max-width: 40ch; text-align: center; font-size: clamp(18px, 2.2vw, 36px); }
    }
    @keyframes salle-flash { 0%, 100% { background: var(--color-surface); } 40% { background: var(--color-accent-tint); } }
    @media (prefers-reduced-motion: reduce) { .salle__current--new { animation: none; } }
  `,
  template: `
    <div class="salle" data-theme="dark">
      @if (denied()) {
        <p class="salle__denied" role="alert">
          <strong>Écran non autorisé.</strong><br />Demandez à l’administrateur une clé d’écran (Administration · Paramétrage · Écrans d’affichage), puis ouvrez le lien qu’il vous remet.
        </p>
      } @else {
        <div class="salle__head"><span>Polyclinique Hèrè de Kati</span><span class="salle__clock">{{ board()?.now }}</span></div>
        <div class="salle__current" [class.salle__current--new]="fresh()" aria-live="polite">
          @if (board()?.current; as c) {
            <span class="salle__label">Numéro appelé</span>
            <strong class="salle__number">{{ c.number }}</strong>
            <span class="salle__dest">{{ c.destination }}</span>
          } @else {
            <span class="salle__idle">Gardez votre ticket : votre numéro sera appelé ici.</span>
          }
        </div>
        @if (board()?.recent?.length) {
          <ul class="salle__recent" aria-label="Appels précédents">
            @for (r of board()!.recent; track r.number) {
              <li class="salle__row"><strong>{{ r.number }}</strong><span>{{ r.destination }}</span></li>
            }
          </ul>
        }
        <div class="salle__foot">
          <span [class.salle__lost]="lost()">{{ lost() ? 'Connexion perdue : l’écran se remettra à jour tout seul.' : 'Écran mis à jour automatiquement.' }}</span>
          <button type="button" class="salle__sound" [attr.aria-pressed]="sound()" (click)="toggleSound()">{{ sound() ? 'Son activé' : 'Activer le son' }}</button>
        </div>
      }
    </div>
  `,
})
export class SalleComponent {
  private readonly http = inject(HttpClient);

  protected readonly board = signal<DisplayBoard | null>(null);
  protected readonly denied = signal(false);
  protected readonly lost = signal(false);
  protected readonly fresh = signal(false);
  protected readonly sound = signal(false);

  private key: string | null = null;
  private last: string | null = null;
  private audio: AudioContext | null = null;

  constructor() {
    this.key = this.readKey();
    if (!this.key) {
      this.denied.set(true);
      return;
    }
    this.load();
    const timer = setInterval(() => this.load(), DISPLAY_REFRESH_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  /** La clé arrive une fois dans le fragment de l'adresse (jamais envoyé au serveur ni écrit dans ses journaux), puis vit sur l'appareil. */
  private readKey(): string | null {
    const fromUrl = /^#([0-9a-f]{64})$/.exec(location.hash)?.[1] ?? null;
    try {
      if (fromUrl) {
        localStorage.setItem(DISPLAY_KEY_STORAGE, fromUrl);
        history.replaceState(null, '', location.pathname);
      }
      return fromUrl ?? localStorage.getItem(DISPLAY_KEY_STORAGE);
    } catch {
      return fromUrl; // stockage indisponible : la clé vaut pour cette page
    }
  }

  private load(): void {
    this.http.get<DisplayBoard>(`${environment.apiUrl}/display/calls`, { headers: { 'X-Display-Key': this.key! } }).subscribe({
      next: (b) => {
        const id = b.current ? `${b.current.number}|${b.current.at}` : null;
        if (id && id !== this.last && this.last !== undefined && this.board() !== null) this.announce();
        this.last = id;
        this.board.set(b);
        this.lost.set(false);
      },
      error: (e: HttpErrorResponse) => {
        if (e.status === 401) {
          // Clé révoquée : on l'oublie, l'écran ne montre plus rien.
          try { localStorage.removeItem(DISPLAY_KEY_STORAGE); } catch { /* rien à effacer */ }
          this.board.set(null);
          this.denied.set(true);
        } else {
          this.lost.set(true);
        }
      },
    });
  }

  /** Nouvel appel : la carte clignote deux fois et, si le son est activé sur cet écran, un carillon. */
  private announce(): void {
    this.fresh.set(false);
    setTimeout(() => this.fresh.set(true));
    if (this.sound() && this.audio) this.chime(this.audio);
  }

  /** Les navigateurs n'autorisent le son qu'après un geste : c'est ce bouton, à toucher une fois sur l'écran. */
  protected toggleSound(): void {
    if (this.sound()) {
      this.sound.set(false);
      return;
    }
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume();
      this.chime(this.audio);
      this.sound.set(true);
    } catch {
      this.sound.set(false);
    }
  }

  /** Deux notes brèves, produites par le navigateur (aucun fichier son). */
  private chime(ctx: AudioContext): void {
    [660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.28;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }
}
