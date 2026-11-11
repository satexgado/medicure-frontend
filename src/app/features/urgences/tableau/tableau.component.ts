import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ErBoard, ErRow, LEVEL_STYLE, STATUS_TONE, UNTRIAGED_STYLE, duration } from '../data/er.model';
import { ErService } from '../data/er.service';
import { ArriveeDrawerComponent } from '../arrivee/arrivee-drawer.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const REFRESH_MS = 30000;

/** Tableau des urgences (niveau, patient, motif, attente, box, soignant, statut) et affichage mural à identité minimale. */
@Component({
  selector: 'app-er-board',
  imports: [IconComponent, ArriveeDrawerComponent],
  templateUrl: './tableau.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableauComponent {
  /** Tiroir d'arrivée ouvert (`?arrivee=1`) : Retour du navigateur le ferme. */
  readonly arrivee = input<string>();

  private readonly api = inject(ErService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  protected readonly tone = STATUS_TONE;
  protected readonly board = signal<ErBoard | null>(null);
  protected readonly wall = signal(false);
  protected readonly canRegister = computed(() => this.auth.hasPermission(Permission.UrgencesCreer));

  constructor() {
    this.load();
    // L'écran vit de longues heures : il se rafraîchit seul (les attentes avancent, les arrivées apparaissent).
    const timer = setInterval(() => this.load(), REFRESH_MS);
    // Touche N = nouvelle arrivée (jamais pendant une saisie, ni avec un raccourci du navigateur).
    const onKey = (e: KeyboardEvent): void => {
      const t = e.target;
      const typing = t instanceof Element && !!t.closest('input, textarea, select, [contenteditable="true"]');
      if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing && this.canRegister() && !this.wall()) this.openArrival(true);
    };
    document.addEventListener('keydown', onKey);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
    });
  }

  private load(): void {
    this.api.board().subscribe({ next: (b) => this.board.set(b), error: () => undefined });
  }

  protected style(level: number | null): { bg: string; fg: string } {
    return level ? LEVEL_STYLE[level] : UNTRIAGED_STYLE;
  }

  protected elapsed(r: ErRow): string {
    return duration(r.elapsed);
  }

  protected summary(b: ErBoard): string {
    return `${b.total} patient${b.total > 1 ? 's' : ''} présent${b.total > 1 ? 's' : ''} · ${b.overdue} délai(s) dépassé(s)`;
  }

  /** Affichage mural : lisible de loin et visible de tous, donc le strict minimum d'identité. */
  protected wallName(r: ErRow): string {
    if (r.unknown && !r.name.includes(' ')) return `${r.name}${r.sex ? ` · ${r.sex === 'F' ? 'femme' : 'homme'}` : ''}`;
    const [first, second] = r.name.split(' ');
    return second ? `${first} ${second[0]}.` : first;
  }

  protected openArrival(open: boolean): void {
    void this.router.navigate([], { queryParams: { arrivee: open ? 1 : null }, queryParamsHandling: 'merge' });
  }

  /** Arrivée enregistrée : « et trier » ouvre la visite sur le triage ; sinon le patient apparaît « À trier » sur le tableau. */
  protected arrived(e: { visit: { id: number }; triage: boolean }): void {
    if (e.triage) void this.router.navigate(['/urgences/visite', e.visit.id], { fragment: 'triage' });
    else {
      this.openArrival(false);
      this.load();
    }
  }

  protected open(r: ErRow): void {
    void this.router.navigate(['/urgences/visite', r.id]);
  }
}
