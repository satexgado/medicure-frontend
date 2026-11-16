import { Appointment } from './agenda.model';
import { isLocked, notifyOutcome, statusClass, statusTone } from './appointment.util';

const appt = (over: Partial<Appointment>): Appointment => ({
  id: 1, patient: { code: 'MED-000001', nom_complet: 'TEST Patient', age: 30, telephone: '70 00 00 00', compte_portail: false },
  practitioner: { id: 1, name: 'Dr Test', short_name: 'Dr Test' }, date: '2026-10-29', start: '09:00', end: '09:30', duration: 30,
  motif: 'Contrôle', type: 'Consultation sur place', canal: 'Téléphone', status: 'Prévu', priority: false, arrived_at: null,
  wait_minutes: null, ticket: null, late_minutes: 0, cancel_reason: null, to_confirm: false, ...over,
});

describe('appointment.util', () => {
  it('associe une teinte à chaque statut (jamais la couleur seule : le libellé est toujours affiché)', () => {
    expect(statusTone('Prévu')).toBe('neutral');
    expect(statusTone('Arrivé')).toBe('primary');
    expect(statusTone('En attente')).toBe('warning');
    expect(statusTone('En consultation')).toBe('info');
    expect(statusTone('Terminé')).toBe('success');
    expect(statusTone('Absent')).toBe('offline');
    expect(statusClass('Prévu')).toBe('status');
    expect(statusClass('Terminé')).toBe('status status--success');
  });

  it('verrouille les rendez-vous commencés, terminés ou annulés', () => {
    expect(isLocked(appt({ status: 'Prévu' }))).toBe(false);
    expect(isLocked(appt({ status: 'Arrivé' }))).toBe(false);
    expect(isLocked(appt({ status: 'En consultation' }))).toBe(true);
    expect(isLocked(appt({ status: 'Terminé' }))).toBe(true);
    expect(isLocked(appt({ status: 'Annulé' }))).toBe(true);
  });

  it('dit si le patient est notifié dans son portail ou ajouté à « À prévenir »', () => {
    expect(notifyOutcome(appt({}))).toBe('Ajouté à « À prévenir ».');
    expect(notifyOutcome(appt({ patient: { ...appt({}).patient, compte_portail: true } }))).toBe('Patient notifié dans son portail.');
  });
});
