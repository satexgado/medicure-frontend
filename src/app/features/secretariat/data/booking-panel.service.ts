import { Injectable, signal } from '@angular/core';
import { Appointment, PatientRef } from './agenda.model';

export interface BookingPreset {
  practitionerId?: number;
  date?: string;
  start?: string;
  patient?: PatientRef | null;
  freedSlotId?: number;
}

export type PanelState =
  | { mode: 'detail'; appointment: Appointment }
  | { mode: 'form'; editing: Appointment | null; preset: BookingPreset }
  | null;

/** État du panneau latéral (réservation, modification, détail) partagé par les écrans du secrétariat. */
@Injectable({ providedIn: 'root' })
export class BookingPanelService {
  readonly state = signal<PanelState>(null);
  /** Rendez-vous dont l'annulation est en cours de confirmation (modale). */
  readonly cancelTarget = signal<Appointment | null>(null);
  /** Incrémenté après chaque changement : les écrans rechargent leurs données. */
  readonly version = signal(0);

  openNew(preset: BookingPreset = {}): void {
    this.state.set({ mode: 'form', editing: null, preset });
  }

  openDetail(appointment: Appointment): void {
    this.state.set({ mode: 'detail', appointment });
  }

  edit(appointment: Appointment): void {
    this.state.set({
      mode: 'form',
      editing: appointment,
      preset: { practitionerId: appointment.practitioner.id, date: appointment.date, start: appointment.start },
    });
  }

  askCancel(appointment: Appointment): void {
    this.cancelTarget.set(appointment);
  }

  close(): void {
    this.state.set(null);
    this.cancelTarget.set(null);
  }

  changed(): void {
    this.version.update((v) => v + 1);
  }
}
