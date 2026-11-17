import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { HandoverBoard, HandoverCard } from './releve.model';
import { HandoverService } from './releve.service';

const user = (id: number, permissions: Permission[]): AuthUser => ({
  id, name: 'Test', login: 't', fonction: '', service: '', roles: ['Rôle libre'], permissions, full_access: false, must_change_password: false, mfa_required: false,
});

const card = (key: string, reviewed = false): HandoverCard => ({
  key, kind: 'stay', code: 'MED-000001', name: 'DIALLO Bakary', sex: 'M', age: 40, place: { label: '103 A', service: null, room: null }, motif: null, doctor: null, day: 2,
  stay_code: null, flags: [], attention: 'none', changed_at: null, reviewed, reviewed_at: null,
});

const board = (patients: HandoverCard[]): HandoverBoard => ({
  since: '2026-11-02T07:00:00+00:00', window: 'previous', windows: [{ key: 'previous', label: 'Équipe précédente', since: '2026-11-02T07:00:00+00:00' }], scope: 'all', can_mine: false,
  sections: [], summary: { patients: patients.length, to_review: patients.filter((p) => !p.reviewed).length, red: 0, amber: 0, quiet: patients.length }, last_handover: null, patients,
  generated_at: '2026-11-02T10:00:00+00:00',
});

async function setup(permissions: Permission[]) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(3, permissions));
  await boot;
  const service = TestBed.inject(HandoverService);
  TestBed.tick();
  return { http, service };
}

describe('HandoverService', () => {
  it('sans droit de lecture des séjours ou des urgences : aucune requête', async () => {
    const { http, service } = await setup([Permission.CaisseVoir]);
    service.load();
    http.expectNone((r) => r.url === '/api/handover');
    expect(service.canEnter()).toBe(false);
  });

  it('retient la fenêtre et l’étendue choisies par le serveur, et les renvoie à la relecture', async () => {
    const { http, service } = await setup([Permission.HospitalisationVoir]);
    service.load();
    http.expectOne((r) => r.url === '/api/handover' && !r.params.has('window')).flush(board([card('p1')]));
    service.load({ window: '12h', refresh: true });
    const req = http.expectOne((r) => r.url === '/api/handover');
    expect(req.request.params.get('window')).toBe('12h');
    expect(req.request.params.get('scope')).toBe('all');
    expect(req.request.params.get('refresh')).toBe('1');
    req.flush(board([card('p1')]));
  });

  it('relever un patient s’affiche tout de suite et s’annule si le serveur refuse', async () => {
    const { http, service } = await setup([Permission.UrgencesVoir]);
    service.load();
    http.expectOne((r) => r.url === '/api/handover').flush(board([card('p1'), card('p2')]));

    service.setReviewed(service.board()!.patients[0], true);
    expect(service.board()!.summary.to_review).toBe(1);
    http.expectOne('/api/handover/reviews').flush({}, { status: 500, statusText: 'x' });
    expect(service.board()!.summary.to_review).toBe(2);

    service.setReviewed(service.board()!.patients[0], true);
    http.expectOne('/api/handover/reviews').flush({ key: 'p1', reviewed: true });
    expect(service.board()!.patients[0].reviewed).toBe(true);
    service.setReviewed(service.board()!.patients[0], false);
    http.expectOne('/api/handover/reviews/p1').flush({ key: 'p1', reviewed: false });
    expect(service.board()!.summary.to_review).toBe(2);
  });

  it('prendre la relève envoie la fenêtre affichée, puis relit le tableau', async () => {
    const { http, service } = await setup([Permission.HospitalisationVoir]);
    service.load();
    http.expectOne((r) => r.url === '/api/handover').flush(board([card('p1')]));
    service.acknowledge();
    const ack = http.expectOne('/api/handover/acknowledge');
    expect(ack.request.body).toEqual({ window: 'previous', scope: 'all' });
    ack.flush({ at: '2026-11-02T10:05:00+00:00', patients: 1 });
    expect(service.taken()?.patients).toBe(1);
    http.expectOne((r) => r.url === '/api/handover' && r.params.get('refresh') === '1').flush(board([card('p1', true)]));
  });

  it('une panne laisse le dernier tableau connu et le dit', async () => {
    const { http, service } = await setup([Permission.HospitalisationVoir]);
    service.load();
    http.expectOne((r) => r.url === '/api/handover').flush(board([card('p1')]));
    service.load({ refresh: true });
    http.expectOne((r) => r.url === '/api/handover').flush({}, { status: 500, statusText: 'x' });
    expect(service.failed()).toBe(true);
    expect(service.board()).not.toBeNull();
  });
});
