import { CallBack } from '../data/agenda.model';
import { appointmentWhen, orderQueue, outcomeByKey, telHref } from './call-desk.util';

const row = (id: number): CallBack => ({
  id, kind: 'change', patient: { code: 'MED-000001', nom_complet: 'TEST Patient', telephone: '66 74 30 19' }, what: 'RDV annulé', reason: 'Demande du patient',
  appointment: null, attempts: 0, last_attempt_at: null, retry_at: null, done: false, done_at: null, outcome: null,
});

describe('call-desk.util', () => {
  it('fabrique un lien tel: à partir d’un numéro saisi à la main', () => {
    expect(telHref('66 74 30 19')).toBe('tel:66743019');
    expect(telHref('+223 66 74 30 19')).toBe('tel:+22366743019');
    expect(telHref('(+223) 66-74-30-19')).toBe('tel:+22366743019');
    expect(telHref('66+74')).toBeNull();
  });

  it('ne propose aucun lien sans numéro exploitable', () => {
    expect(telHref(null)).toBeNull();
    expect(telHref('')).toBeNull();
    expect(telHref('n/a')).toBeNull();
  });

  it('dit le rendez-vous comme on le dirait au téléphone', () => {
    const short = (d: string) => `court ${d}`;
    const a = { date: '2026-11-16', time: '14:30', doctor: 'Dr Keïta', in_minutes: 125, urgent: true };

    expect(appointmentWhen(a, '2026-11-16', '2026-11-17', short)).toEqual({ label: "Aujourd'hui 14:30", in: 'dans 2 h 05' });
    expect(appointmentWhen({ ...a, date: '2026-11-17', in_minutes: 900 }, '2026-11-16', '2026-11-17', short).label).toBe('Demain 14:30');
    expect(appointmentWhen({ ...a, date: '2026-11-20', in_minutes: 5000 }, '2026-11-16', '2026-11-17', short)).toEqual({ label: 'court 2026-11-20 14:30', in: null });
  });

  it('passer un appel le descend en fin de file sans le faire disparaître', () => {
    const rows = [row(1), row(2), row(3)];

    expect(orderQueue(rows, new Set()).map((r) => r.id)).toEqual([1, 2, 3]);
    expect(orderQueue(rows, new Set([1])).map((r) => r.id)).toEqual([2, 3, 1]);
    expect(orderQueue(rows, new Set([1, 2, 3])).map((r) => r.id)).toEqual([1, 2, 3]);
  });

  it('associe les touches 1, 2, 3 aux issues dans l’ordre du serveur', () => {
    const keys = ['reached', 'no_answer', 'wrong_number'];

    expect(outcomeByKey(keys, '1')).toBe('reached');
    expect(outcomeByKey(keys, '3')).toBe('wrong_number');
    expect(outcomeByKey(keys, '4')).toBeNull();
    expect(outcomeByKey(keys, '0')).toBeNull();
    expect(outcomeByKey(keys, 'a')).toBeNull();
  });
});
