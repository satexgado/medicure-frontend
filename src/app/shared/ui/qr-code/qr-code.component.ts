import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import qrcode from 'qrcode-generator';

/**
 * QR code dessiné localement (SVG) à partir d’un texte : rien n’est envoyé à un service extérieur. Sert à l’enrôlement de la double authentification
 * (l’URI `otpauth://` contient le secret : elle ne quitte jamais le navigateur).
 */
@Component({
  selector: 'app-qr-code',
  template: `
    @if (path(); as p) {
      <svg class="qr" [attr.viewBox]="'0 0 ' + p.size + ' ' + p.size" role="img" [attr.aria-label]="label()" shape-rendering="crispEdges">
        <rect width="100%" height="100%" fill="#fff" />
        <path [attr.d]="p.d" fill="#000" />
      </svg>
    }
  `,
  styles: `
    :host { display: inline-block; }
    .qr { width: 200px; height: 200px; display: block; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QrCodeComponent {
  readonly value = input.required<string>();
  readonly label = input("Code QR à scanner avec l'application d'authentification");

  /** Modules sombres en un seul tracé, avec la marge de 4 modules exigée par les lecteurs. */
  protected readonly path = computed(() => {
    const value = this.value();
    if (!value) return null;
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    const margin = 4;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (qr.isDark(r, c)) d += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }

    return { d, size: n + margin * 2 };
  });
}
