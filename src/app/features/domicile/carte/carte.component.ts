import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { fcfa } from '../../caisse/data/cash.util';
import { VisitRow } from '../data/home.model';
import { HomeCareStore } from '../data/home.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface Pin {
  id: number;
  x: number;
  y: number;
  label: string;
  icon: string;
  color: string;
  title: string;
}

const RING_SIZES = [180, 340, 520];
const GOLDEN_ANGLE = (137.5 * Math.PI) / 180;

/**
 * Carte schématique : la zone de chaque demande fixe son anneau, l'angle est indicatif. Aucune géolocalisation n'est
 * enregistrée (un fond de carte réel et le géocodage des adresses restent à décider).
 */
@Component({
  imports: [IconComponent],
  selector: 'app-home-map',
  templateUrl: './carte.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeMapComponent {
  protected readonly store = inject(HomeCareStore);
  protected readonly fcfa = fcfa;

  /** Zones délimitées par un anneau (la zone « autres » n'en a pas : c'est tout le reste). */
  protected readonly rings = computed(() => this.store.zones().filter((z) => !z.is_fallback).slice(0, RING_SIZES.length).map((z, i) => ({ size: RING_SIZES[i], margin: -RING_SIZES[i] / 2, color: z.color })));

  protected readonly pins = computed<Pin[]>(() => {
    const zones = this.store.zones();
    return (this.store.queue()?.requests ?? [])
      .filter((r) => r.status !== 'Annulée')
      .map((r) => {
        const index = Math.max(0, zones.findIndex((z) => z.id === r.zone?.id));
        const { x, y } = this.position(r, index);

        return { id: r.id, x, y, label: r.patient.nom_complet.split(' ')[0], icon: r.status === 'En route' ? 'directions_car' : 'home', color: this.color(r), title: `${r.patient.nom_complet} · ${r.status}` };
      });
  });

  /** Rayon au milieu de la bande de la zone, angle déterminé par la demande : la même demande reste au même endroit. */
  private position(r: VisitRow, zoneIndex: number): { x: number; y: number } {
    const outer = RING_SIZES[Math.min(zoneIndex, RING_SIZES.length - 1)] / 2;
    const inner = zoneIndex === 0 ? 0 : RING_SIZES[zoneIndex - 1] / 2;
    const radius = zoneIndex >= RING_SIZES.length ? 290 : (inner + outer) / 2;
    const angle = r.id * GOLDEN_ANGLE;

    return { x: Math.round(Math.cos(angle) * radius), y: Math.round(Math.sin(angle) * radius * 0.8) };
  }

  private color(r: VisitRow): string {
    if (r.status === 'En route') return 'var(--color-info)';
    if (r.status === 'Nouvelle' || r.status === 'À valider') return 'var(--color-warning)';
    return r.status === 'Réalisée' ? 'var(--color-offline)' : 'var(--color-accent)';
  }
}
