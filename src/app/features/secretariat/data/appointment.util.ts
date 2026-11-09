import { Appointment, AppointmentStatus, LOCKED_STATUSES } from './agenda.model';

export type StatusTone = 'neutral' | 'primary' | 'warning' | 'info' | 'success' | 'offline';

/** Teinte d'un statut de rendez-vous (couleurs de la maquette ; toujours accompagnée du libellé). */
export function statusTone(status: AppointmentStatus): StatusTone {
  switch (status) {
    case 'Arrivé': return 'primary';
    case 'En attente': return 'warning';
    case 'En consultation': return 'info';
    case 'Terminé': return 'success';
    case 'Absent': return 'offline';
    default: return 'neutral'; // Prévu, Annulé
  }
}

/** Classes du badge `.status` pour un statut. */
export function statusClass(status: AppointmentStatus): string {
  const tone = statusTone(status);
  return tone === 'neutral' ? 'status' : `status status--${tone}`;
}

export function isLocked(a: Appointment): boolean {
  return LOCKED_STATUSES.includes(a.status);
}

/** Phrase de retour après un déplacement : patient notifié dans son portail, ou ajouté à « À prévenir ». */
export function notifyOutcome(a: Appointment): string {
  return a.patient.compte_portail ? 'Patient notifié dans son portail.' : 'Ajouté à « À prévenir ».';
}
