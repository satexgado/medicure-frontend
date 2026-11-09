import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ErBoard, ErRow, LEVEL_STYLE, STATUS_TONE, UNTRIAGED_STYLE, duration } from '../data/er.model';
import { ErService } from '../data/er.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const REFRESH_MS = 30000;

/** Tableau des urgences (niveau, patient, motif, attente, box, soignant, statut) et affichage mural à identité minimale. */
@Component({
  selector: 'app-er-board',
  imports: [IconComponent, RouterLink],
  templateUrl: './tableau.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TableauComponent {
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
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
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

  protected open(r: ErRow): void {
    void this.router.navigate([r.level ? '/urgences/fiche' : '/urgences/triage', r.id]);
  }
}
