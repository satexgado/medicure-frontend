import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { markdownToHtml } from './markdown.util';

interface Chapter {
  slug: string;
  title: string;
  summary: string;
  permissions: string[];
}

/** Aide en ligne : un guide par profil (fichiers `public/help/*.md`), limité à ce que l'utilisateur a le droit d'utiliser. */
@Component({
  selector: 'app-aide',
  imports: [RouterLink],
  template: `
    <div class="page page--wide">
      <div class="page__head"><div><span class="page__eyebrow">Guides par profil</span><h1 class="page__title">Aide</h1></div></div>
      <div class="help">
        <nav class="help__nav panel" aria-label="Chapitres">
          @for (c of visible(); track c.slug) {
            <a class="help__link" [routerLink]="['/aide', c.slug]" [class.help__link--on]="c.slug === current()?.slug"><strong>{{ c.title }}</strong><small>{{ c.summary }}</small></a>
          }
        </nav>
        <article class="help__body panel" aria-live="polite">
          @if (html(); as h) { <div [innerHTML]="h"></div> } @else { <p class="adm-muted">{{ message() }}</p> }
        </article>
      </div>
    </div>
  `,
  styles: `
    .help { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 16px; align-items: start; }
    .help__nav { display: flex; flex-direction: column; padding: 6px; }
    .help__link { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border-radius: var(--radius-md); color: var(--color-text-primary); text-decoration: none; }
    .help__link small { color: var(--color-text-secondary); }
    .help__link:hover { background: var(--color-surface-2); }
    .help__link--on { background: var(--color-accent-tint); }
    .help__body { padding: 8px 24px 20px; line-height: 1.55; }
    .help__body :is(h1, h2, h3) { margin: 18px 0 6px; }
    .help__body code { background: var(--color-sunken); padding: 1px 5px; border-radius: 4px; }
    @media (max-width: 900px) { .help { grid-template-columns: minmax(0, 1fr); } }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AideComponent {
  /** Chapitre demandé (paramètre de route). */
  readonly slug = input<string>();

  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);

  protected readonly chapters = signal<Chapter[]>([]);
  protected readonly html = signal<SafeHtml | null>(null);
  protected readonly message = signal('Chargement…');
  protected readonly visible = computed(() => this.chapters().filter((c) => this.auth.hasAnyPermission(c.permissions as Permission[])));
  protected readonly current = computed<Chapter | null>(() => this.visible().find((c) => c.slug === this.slug()) ?? this.visible()[0] ?? null);

  constructor() {
    this.http.get<Chapter[]>('/help/chapters.json').subscribe({ next: (c) => this.chapters.set(c), error: () => this.message.set("L'aide n'a pas pu être chargée.") });
    effect(() => {
      const c = this.current();
      if (!c) return;
      this.html.set(null);
      this.http.get(`/help/${c.slug}.md`, { responseType: 'text' }).subscribe({
        next: (md) => this.html.set(this.sanitizer.bypassSecurityTrustHtml(markdownToHtml(md))),   // le texte est échappé par markdownToHtml
        error: () => this.message.set("Ce guide n'a pas pu être chargé."),
      });
    });
  }
}
