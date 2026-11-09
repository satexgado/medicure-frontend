import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ToastService } from '../../../core/services/toast.service';
import { PortalDevice } from '../data/portal.model';
import { PortalService } from '../data/portal.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/** Mes appareils : ceux sur lesquels la connexion est mémorisée ; le patient peut en révoquer un ou tous. */
@Component({
  imports: [IconComponent],
  selector: 'app-portail-appareils',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pt-stack">
      <p class="pt-muted">Sur ces appareils, une session inactive se verrouille au lieu de se fermer : votre mot de passe suffit pour la rouvrir. Révoquez ceux que vous n'utilisez plus ou que vous avez perdus.</p>
      @for (d of devices(); track d.id) {
        <div class="pt-row pt-row--static">
          <mc-icon name="smartphone" class="pt-row__icon" aria-hidden="true"></mc-icon>
          <span class="pt-row__txt"><strong>{{ d.label }}@if (d.current) { <span class="pt-new">Cet appareil</span> }</strong><span class="pt-muted">Utilisé le {{ d.last_used ?? '—' }} · expire le {{ d.expires }}</span></span>
          <button type="button" class="pt-btn pt-btn--secondary" (click)="revoke(d.id)">Révoquer</button>
        </div>
      } @empty { <div class="pt-empty">Aucun appareil enregistré.</div> }
      @if (devices().length) { <button type="button" class="pt-btn pt-btn--secondary" (click)="revokeAll()">Tout révoquer</button> }
    </div>
  `,
})
export class PortailAppareilsComponent {
  private readonly portal = inject(PortalService);
  private readonly toast = inject(ToastService);
  protected readonly devices = signal<PortalDevice[]>([]);

  constructor() {
    void this.portal.devices().then((d) => this.devices.set(d)).catch(() => this.devices.set([]));
  }

  protected async revoke(id: number): Promise<void> {
    this.devices.set(await this.portal.revokeDevice(id));
    this.toast.success('Appareil révoqué.');
  }

  protected async revokeAll(): Promise<void> {
    await this.portal.revokeAllDevices();
    this.devices.set([]);
    this.toast.success('Tous les appareils sont révoqués.');
  }
}
