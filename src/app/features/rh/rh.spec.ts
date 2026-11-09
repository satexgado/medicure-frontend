import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { AbsencesComponent } from './absences/absences.component';
import { AbsenceRow, FeeReport, HrOptions, Planning, StaffRow } from './data/hr.model';
import { shiftMonth } from './data/hr.service';
import { HonorairesComponent } from './honoraires/honoraires.component';
import { PersonnelComponent } from './personnel/personnel.component';
import { PlanningsComponent } from './plannings/plannings.component';

const OPTIONS: HrOptions = {
  statuses: ['Salarié', 'Vacataire'], absence_types: ['Congé annuel', 'Formation'], blocks: { all: 'Toute affectation', garde: 'Les gardes', none: 'Rien' },
  shift_codes: { C: 'Consultation', G: 'Garde 24 h' }, guard_fee: 25000, credential_types: ['Diplôme'], staff: [{ id: 1, name: 'Dr Moussa Keïta' }],
};
const permit = (permissions: string[]) => ({ provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } });
const setup = (permissions: string[]) => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), permit(permissions)] });
  return TestBed.inject(HttpTestingController);
};
const planning = (over: Partial<Planning> = {}): Planning => ({
  month: '2026-11', label: 'Novembre 2026', conflicts: [], published: null, codes: [{ code: 'C', label: 'Consultation' }, { code: 'G', label: 'Garde 24 h' }],
  days: [{ day: '2026-11-01', label: 'D1', weekend: true, past: true }, { day: '2026-11-04', label: 'M4', weekend: false, past: false }],
  staff: [{ id: 1, name: 'Dr Moussa Keïta', cells: [{ code: 'C', conflict: false }, { code: '', conflict: false }] }], ...over,
});

describe('shiftMonth', () => {
  it('passe d’un mois à l’autre à travers les années', () => {
    expect(shiftMonth('2026-11', 1)).toBe('2026-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
  });
});

describe('PlanningsComponent', () => {
  let http: HttpTestingController;
  let page: { month: { set: (v: string) => void }; plan: () => Planning | null; publishable: () => boolean; cycle: (id: number, day: string, code: string) => void; publish: () => void; go: (d: number) => void };

  const open = (permissions: string[], p: Planning = planning()) => {
    http = setup(permissions);
    page = TestBed.createComponent(PlanningsComponent).componentInstance as unknown as typeof page;
    http.expectOne((r) => r.url === '/api/hr/planning').flush(p);
  };

  afterEach(() => http.verify());

  it('un clic fait passer la case au code suivant : vide → C → G → V → A → vide', () => {
    open([Permission.RhVoir, Permission.RhModifier]);
    const sent: string[] = [];
    for (const [from, to] of [['', 'C'], ['C', 'G'], ['G', 'V'], ['V', 'A'], ['A', '']] as const) {
      page.cycle(1, '2026-11-04', from);
      const req = http.expectOne('/api/hr/shifts');
      expect(req.request.body).toEqual({ staff_id: 1, day: '2026-11-04', code: to });
      sent.push(to);
      req.flush(planning());
    }
    expect(sent).toEqual(['C', 'G', 'V', 'A', '']);
  });

  it('la publication est refusée par l’interface tant qu’il reste un conflit', () => {
    open([Permission.RhVoir, Permission.RhValider], planning({ conflicts: ['Aucune garde le 10/11'] }));
    expect(page.publishable()).toBe(false);
    page.publish();
    http.expectNone((r) => r.url === '/api/hr/planning/publish');
  });

  it('un mois sans conflit se publie une fois, puis le bouton se verrouille', () => {
    open([Permission.RhVoir, Permission.RhValider]);
    expect(page.publishable()).toBe(true);
    page.publish();
    http.expectOne((r) => r.url === '/api/hr/planning/publish').flush(planning({ published: { at: '02/11 à 09:40', by: 'K. Cissé' } }));
    expect(page.publishable()).toBe(false);
  });

  it('changer de mois recharge le planning du mois demandé', () => {
    open([Permission.RhVoir]);
    page.month.set('2026-11');
    page.go(1);
    const req = http.expectOne((r) => r.url === '/api/hr/planning');
    expect(req.request.params.get('month')).toBe('2026-12');
    req.flush(planning({ month: '2026-12', label: 'Décembre 2026' }));
    expect(page.plan()?.label).toBe('Décembre 2026');
  });
});

describe('AbsencesComponent', () => {
  let http: HttpTestingController;
  let page: { rows: () => AbsenceRow[]; impact: (a: AbsenceRow) => string; pending: () => number; decide: (a: AbsenceRow, accept: boolean) => void; formValid: () => boolean; staffId: { set: (v: number) => void }; type: { set: (v: string) => void }; from: { set: (v: string) => void }; to: { set: (v: string) => void }; save: () => void };
  const row = (over: Partial<AbsenceRow> = {}): AbsenceRow => ({ id: 5, who: 'Dr Moussa Keïta', type: 'Congé annuel', asked: '24/10/2026', when: '09/11 – 13/11/2026', status: 'En attente', decided_by: null, impact: 2, has_agenda: true, ...over });

  beforeEach(() => {
    http = setup([Permission.RhVoir, Permission.RhCreer, Permission.RhValider]);
    page = TestBed.createComponent(AbsencesComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/hr/options').flush(OPTIONS);
    http.expectOne('/api/hr/absences').flush([row(), row({ id: 6, who: 'Ibrahim Diarra', impact: 0, has_agenda: false })]);
  });

  afterEach(() => http.verify());

  it('affiche l’effet sur l’agenda tel que le serveur le compte', () => {
    expect(page.pending()).toBe(2);
    expect(page.impact(page.rows()[0])).toBe('2 rendez-vous à déplacer');
    expect(page.impact(page.rows()[1])).toBe('Pas d\'agenda de rendez-vous');
    expect(page.impact(row({ status: 'Validée', impact: 3 }))).toBe('3 rendez-vous annulé(s)');
  });

  it('valide ou refuse par la route correspondante et remplace la liste par celle du serveur', () => {
    page.decide(page.rows()[0], true);
    const accept = http.expectOne('/api/hr/absences/5/accept');
    expect(accept.request.method).toBe('POST');
    accept.flush([row({ status: 'Validée', decided_by: 'K. Cissé' })]);
    expect(page.rows()).toHaveLength(1);
    page.decide(page.rows()[0], false);
    http.expectOne('/api/hr/absences/5/refuse').flush([]);
    expect(page.rows()).toHaveLength(0);
  });

  it('l’enregistrement exige une personne, un type et des dates cohérentes', () => {
    expect(page.formValid()).toBe(false);
    page.staffId.set(1);
    page.type.set('Formation');
    page.from.set('2026-12-10');
    page.to.set('2026-12-09');
    expect(page.formValid()).toBe(false);
    page.to.set('2026-12-12');
    expect(page.formValid()).toBe(true);
    page.save();
    const req = http.expectOne('/api/hr/absences');
    expect(req.request.body).toEqual({ staff_id: 1, type: 'Formation', starts_on: '2026-12-10', ends_on: '2026-12-12' });
    req.flush([row()]);
  });
});

describe('HonorairesComponent', () => {
  let http: HttpTestingController;
  let page: { report: () => FeeReport | null; setPercent: (r: FeeReport['rows'][number], raw: string, field?: HTMLInputElement) => void };
  const report = (percent = 60): FeeReport => ({
    month: '2026-11', label: 'Novembre 2026', total: 31000, guard_fee: 25000,
    rows: [{ staff_id: 2, name: 'Dr Issa Traoré', specialty: 'Médecin généraliste', status: 'Associé', salaried: false, acts: 1, revenue: 10000, percent, guards: 1, guard_fee: 25000, share: 6000, fee: 31000 }],
  });

  beforeEach(() => {
    http = setup([Permission.RhVoir, Permission.RhExporter, Permission.RhValider]);
    page = TestBed.createComponent(HonorairesComponent).componentInstance as unknown as typeof page;
    http.expectOne((r) => r.url === '/api/hr/fees').flush(report());
  });

  afterEach(() => http.verify());

  it('refuse une part hors de 0–100 sans interroger le serveur et remet le champ à la valeur enregistrée', () => {
    const field = document.createElement('input');
    field.value = '101';
    page.setPercent(page.report()!.rows[0], '101', field);
    http.expectNone((r) => r.url.includes('fee-percent'));
    expect(field.value).toBe('60');
    page.setPercent(page.report()!.rows[0], '60');   // inchangée : rien à envoyer
    http.expectNone((r) => r.url.includes('fee-percent'));
  });

  it('envoie la nouvelle part et affiche le total recalculé par le serveur', () => {
    page.setPercent(page.report()!.rows[0], '70');
    const req = http.expectOne((r) => r.url === '/api/hr/staff/2/fee-percent');
    expect(req.request.body).toEqual({ percent: 70 });
    req.flush({ ...report(70), total: 32000 });
    expect(page.report()?.total).toBe(32000);
  });
});

describe('PersonnelComponent', () => {
  it('liste le personnel, signale les habilitations à surveiller et cache les actions sans droit', () => {
    const http = setup([Permission.RhVoir]);
    const page = TestBed.createComponent(PersonnelComponent).componentInstance as unknown as { alerts: () => number; canCreate: () => boolean; canEdit: () => boolean; selected: () => StaffRow | null; staffValid: () => boolean };
    http.expectOne('/api/hr/options').flush(OPTIONS);
    const staff = (id: number, state: StaffRow['credential_state']): StaffRow => ({ id, name: `P${id}`, function: 'Médecin', service: 'Médecine', status: 'Salarié', planned: true, has_agenda: true, credential_state: state, credentials: [] });
    http.expectOne('/api/hr/staff').flush([staff(1, 'ok'), staff(2, 'soon'), staff(3, 'expired')]);
    expect(page.alerts()).toBe(2);
    expect(page.selected()?.id).toBe(1);
    expect([page.canCreate(), page.canEdit()]).toEqual([false, false]);
    expect(page.staffValid()).toBe(false);
    http.verify();
  });
});
