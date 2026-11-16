import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface DisplayKeyRow {
  id: number;
  label: string;
  created_at: string;
  last_seen_at: string | null;
  revoked: boolean;
}

/**
 * Écrans d'affichage de la salle d'attente : créer une clé (le lien de l'écran est montré UNE fois), voir le dernier contact, révoquer.
 * Une clé n'ouvre que la liste des numéros appelés : aucun dossier, aucun nom.
 */
@Component({
  selector: 'app-display-keys',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="adm-narrow dk">
      <p class="notice notice--plain" role="note">
        <mc-icon name="tv" aria-hidden="true"></mc-icon>
        <span>Un écran de salle d’attente affiche le <strong>numéro appelé</strong> et où aller, jamais un nom. Il n’a pas de compte : il s’ouvre avec le lien créé ici, à saisir une fois sur le téléviseur. Révoquer une clé éteint cet écran aussitôt.</span>
      </p>

      @if (canEdit()) {
        <form class="dk__form" (submit)="$event.preventDefault(); create()">
          <label class="field dk__field"><span class="field__label">Nom de l’écran</span>
            <input class="input" type="text" maxlength="80" placeholder="Salle d’attente principale" [value]="label()" (input)="label.set($any($event.target).value)" />
          </label>
          <button type="submit" class="btn btn--primary" [disabled]="label().trim().length < 2 || busy()"><mc-icon name="add" aria-hidden="true"></mc-icon>Créer la clé</button>
        </form>
      }

      @if (link(); as l) {
        <div class="notice notice--warning dk__link" role="status">
          <span><strong>Lien de l’écran « {{ l.label }} » : notez-le maintenant, il ne sera plus affiché.</strong> Ouvrez-le une fois dans le navigateur du téléviseur.</span>
          <code class="mono dk__url">{{ l.url }}</code>
          <div class="dk__actions">
            <button type="button" class="btn btn--secondary" (click)="copy(l.url)"><mc-icon name="content_copy" aria-hidden="true"></mc-icon>Copier</button>
            <button type="button" class="btn btn--ghost" (click)="link.set(null)">J’ai noté le lien</button>
          </div>
        </div>
      }

      <section class="panel panel--flush" aria-label="Écrans d’affichage">
        <div class="dk__row dk__row--head"><span>Écran</span><span>Créée le</span><span>Dernier contact</span><span>État</span><span></span></div>
        @for (k of keys(); track k.id) {
          <div class="dk__row">
            <strong>{{ k.label }}</strong>
            <span class="mono">{{ k.created_at }}</span>
            <span class="mono">{{ k.last_seen_at ?? 'jamais' }}</span>
            <span class="status" [class]="'status status--' + (k.revoked ? 'neutral' : 'success')">{{ k.revoked ? 'Révoquée' : 'Active' }}</span>
            <span>@if (!k.revoked && canEdit()) { <button type="button" class="btn btn--ghost btn--sm" (click)="revoke(k)">Révoquer</button> }</span>
          </div>
        } @empty {
          <p class="dk__empty">Aucun écran pour le moment.</p>
        }
      </section>
    </div>
  `,
  styles: `
    .dk { display: flex; flex-direction: column; gap: var(--space-4); }
    .dk__form { display: flex; align-items: flex-end; gap: var(--space-3); flex-wrap: wrap; }
    .dk__field { flex: 1; min-width: 220px; }
    .dk__link { flex-direction: column; align-items: stretch; gap: var(--space-2); }
    .dk__url { padding: var(--space-2) var(--space-3); border-radius: var(--radius-sm); background: var(--color-surface); color: var(--color-text-primary); overflow-wrap: anywhere; user-select: all; }
    .dk__actions { display: flex; gap: var(--space-2); flex-wrap: wrap; }
    .dk__row { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1.2fr) minmax(0, 1.2fr) auto minmax(90px, auto); align-items: center; gap: var(--space-3); padding: var(--space-2-5) var(--space-4); border-top: 1px solid var(--color-border); }
    .dk__row--head { border-top: 0; color: var(--color-text-tertiary); font-size: var(--text-sm); font-weight: var(--font-weight-semibold); }
    .dk__empty { margin: 0; padding: var(--space-4); color: var(--color-text-secondary); }
  `,
})
export class DisplayKeysComponent {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly api = `${environment.apiUrl}/admin/display-keys`;

  protected readonly keys = signal<DisplayKeyRow[]>([]);
  protected readonly label = signal('');
  protected readonly busy = signal(false);
  /** Lien complet de l'écran, gardé en mémoire le temps de le noter (jamais relu depuis le serveur). */
  protected readonly link = signal<{ label: string; url: string } | null>(null);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.AdministrationModifier));

  constructor() {
    this.http.get<DisplayKeyRow[]>(this.api).subscribe({ next: (k) => this.keys.set(k), error: (e) => this.toast.error(errorText(e)) });
  }

  protected create(): void {
    const label = this.label().trim();
    if (label.length < 2 || this.busy()) return;
    this.busy.set(true);
    this.http.post<DisplayKeyRow & { token: string }>(this.api, { label }).subscribe({
      next: ({ token, ...row }) => {
        this.busy.set(false);
        this.label.set('');
        this.keys.update((k) => [row, ...k]);
        // La clé va dans le fragment de l'adresse : il n'est jamais envoyé au serveur ni écrit dans ses journaux.
        this.link.set({ label: row.label, url: `${location.origin}/salle#${token}` });
      },
      error: (e) => { this.busy.set(false); this.toast.error(errorText(e)); },
    });
  }

  protected revoke(k: DisplayKeyRow): void {
    this.http.delete<DisplayKeyRow>(`${this.api}/${k.id}`).subscribe({
      next: (row) => { this.keys.update((list) => list.map((x) => (x.id === row.id ? row : x))); this.toast.success(`Écran « ${row.label} » révoqué.`); },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected copy(url: string): void {
    void navigator.clipboard?.writeText(url).then(() => this.toast.success('Lien copié.'), () => this.toast.error('Copie impossible : sélectionnez le lien à la main.'));
  }
}
