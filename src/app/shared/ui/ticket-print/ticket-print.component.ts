import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/**
 * Ticket du jour à remettre au patient (80 mm) : le nom de la polyclinique, son NUMÉRO, la date. Ni nom, ni motif : le ticket peut traîner.
 * Aperçu puis impression par le navigateur (même principe que les étiquettes du laboratoire : `@media print` ne garde que le ticket).
 */
@Component({
  selector: 'mc-ticket-print',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    // ---- Ticket : papier, donc noir sur blanc quel que soit le thème (comme le reçu de caisse).
    .ticket-backdrop { background: var(--color-backdrop); }
    .ticket-wrap { display: flex; gap: var(--space-5); align-items: flex-start; flex-wrap: wrap; justify-content: center; padding: var(--space-4); }
    .ticket-actions { display: flex; flex-direction: column; gap: var(--space-2-5); }
    .ticket-paper { width: 80mm; max-width: 100%; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 14px 10px 18px; background: #fff; color: #000; text-align: center; font-family: var(--font-mono, monospace);
      &__clinic { font-size: 13px; font-weight: 700; }
      &__label { margin-top: 8px; font-size: 12px; }
      &__number { font-size: 64px; line-height: 1; font-weight: 800; letter-spacing: 2px; }
      &__hint { font-size: 11px; line-height: 1.35; }
      &__date { margin-top: 4px; font-size: 11px; }
    }
    @media print {
      .ticket-paper, .ticket-paper * { visibility: visible; }
      .ticket-paper { position: absolute; left: 0; top: 0; }
    }
  `,
  template: `
    <div class="modal-backdrop ticket-backdrop" (click)="closed.emit()">
      <div class="ticket-wrap" role="dialog" aria-modal="true" [attr.aria-label]="'Ticket numéro ' + number()" (click)="$event.stopPropagation()">
        <div class="ticket-paper">
          <span class="ticket-paper__clinic">Polyclinique Hèrè de Kati</span>
          <span class="ticket-paper__label">Votre numéro</span>
          <strong class="ticket-paper__number">{{ number() }}</strong>
          <span class="ticket-paper__hint">Suivez l’écran de la salle d’attente :<br />votre numéro y sera appelé.</span>
          <span class="ticket-paper__date">{{ date() }}</span>
        </div>
        <div class="ticket-actions">
          <button type="button" class="btn btn--primary btn--lg" (click)="print()"><mc-icon name="print" aria-hidden="true"></mc-icon>Imprimer (80 mm)</button>
          <button type="button" class="btn btn--secondary btn--lg" (click)="closed.emit()">Fermer</button>
        </div>
      </div>
    </div>
  `,
})
export class TicketPrintComponent {
  readonly number = input.required<string>();
  readonly closed = output<void>();

  protected date(): string {
    return new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  protected print(): void {
    window.print();
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closed.emit();
  }
}
