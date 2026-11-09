import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { PortalDocument } from '../data/portal-v2.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Mes documents : courriers, comptes rendus et certificats mis à disposition par votre médecin (accès activé requis). */
@Component({
  selector: 'app-portail-documents',
  imports: [IconComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      @if (locked()) {
        <div class="pt-note"><mc-icon name="lock" aria-hidden="true"></mc-icon><span>Activez d'abord l'accès à vos résultats pour voir vos documents. <a routerLink="/portail/resultats">Activer</a></span></div>
      }
      @for (d of docs(); track d.id) {
        <div class="pt-row">
          <mc-icon [name]="d.icon" class="pt-row__icon" aria-hidden="true"></mc-icon>
          <span class="pt-row__txt"><strong>{{ d.type }}</strong><span class="pt-muted">{{ d.date }}{{ d.doctor ? ' · ' + d.doctor : '' }}</span></span>
          <button type="button" class="pt-icon-btn" [attr.aria-label]="'Télécharger ' + d.type" (click)="download(d)"><mc-icon name="download" aria-hidden="true"></mc-icon></button>
        </div>
      } @empty {
        @if (docs() !== null && !locked()) { <div class="pt-empty">Aucun document pour le moment.</div> }
      }
      <p class="pt-muted">Les documents sont mis à disposition par votre médecin. Certains certificats restent remis en main propre.</p>
    </div>
  `,
})
export class PortailDocumentsComponent {
  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);

  protected readonly docs = signal<PortalDocument[] | null>(null);
  protected readonly locked = signal(false);

  constructor() {
    this.portal.documents().subscribe({
      next: (d) => this.docs.set(d),
      error: (e) => {
        this.docs.set([]);
        this.locked.set(e.status === 403);
      },
    });
  }

  protected download(d: PortalDocument): void {
    this.portal.documentPdf(d.id).subscribe({ next: (b) => this.portal.save(b, `${d.type}-${d.date.replace(/\//g, '-')}.pdf`), error: (e) => this.toast.error(errorText(e)) });
  }
}
