import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../../core/services/auth.service';
import { CallBack, CallCounts, CallOutcome } from '../data/agenda.model';
import { AgendaService } from '../data/agenda.service';
import { PrevenirComponent } from './prevenir.component';

const OUTCOMES: CallOutcome[] = [
  { key: 'reached', label: 'Prévenu', closes: true },
  { key: 'no_answer', label: 'Pas de réponse', closes: false },
  { key: 'wrong_number', label: 'Numéro erroné', closes: true },
];

const row = (id: number, name: string, over: Partial<CallBack> = {}): CallBack => ({
  id, kind: 'change', patient: { code: `MED-00000${id}`, nom_complet: name, telephone: '66 74 30 19' }, what: 'RDV du 17/11/2026 à 08:00 déplacé',
  reason: 'Médecin absent', appointment: { date: '2026-11-17', time: '08:00', doctor: 'Dr Keïta', in_minutes: 600, urgent: false },
  attempts: 0, last_attempt_at: null, retry_at: null, done: false, done_at: null, outcome: null, ...over,
});

const counts = (over: Partial<CallCounts> = {}): CallCounts => ({ ready: 3, change: 3, reminder: 0, later: 0, past: 0, done: 0, first: 'DIARRA Kadiatou · RDV déplacé', ...over });

const ROWS = [row(1, 'DIARRA Kadiatou'), row(2, 'DRABO Seydou'), row(3, 'CAMARA Awa')];

const user = (permissions: Permission[]): AuthUser => ({
  id: 5, name: 'Aminata Traoré', login: 'a.traore', fonction: 'Secrétaire', service: 'Accueil', roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false,
});

async function render(permissions: Permission[], over: { counts?: Partial<CallCounts>; rows?: CallBack[] } = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const boot = TestBed.inject(AuthService).bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions));
  await boot;
  const fixture = TestBed.createComponent(PrevenirComponent);
  fixture.detectChanges();
  const rows = over.rows ?? ROWS;
  http.expectOne((r) => r.url === '/api/call-backs' && r.params.get('view') === 'todo').flush({
    rows, meta: { total: rows.length, page: 1, per_page: 25, last_page: 1 }, counts: counts(over.counts), outcomes: OUTCOMES,
  });
  fixture.detectChanges();

  return { el: fixture.nativeElement as HTMLElement, fixture, http, agenda: TestBed.inject(AgendaService) };
}

const press = (key: string) => document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
const text = (el: HTMLElement) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('PrevenirComponent (poste d’appels)', () => {
  beforeEach(() => {
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} unobserve() {} });
  });

  afterEach(() => vi.unstubAllGlobals());

  const SECRETARY = [Permission.AgendaVoir, Permission.AgendaModifier];

  it('met un seul patient en avant, le numéro en lien tel:, et les autres en dessous', async () => {
    const { el } = await render(SECRETARY);

    expect(text(el.querySelector('.cd-card') as HTMLElement)).toContain('DIARRA Kadiatou');
    expect(text(el.querySelector('.cd-card') as HTMLElement)).toContain('Appel 1 sur 3');
    expect(el.querySelector('.cd-tel')?.getAttribute('href')).toBe('tel:66743019');
    expect(Array.from(el.querySelectorAll('.cd-row:not(.cd-row--head) strong')).map((s) => s.textContent)).toEqual(['DRABO Seydou', 'CAMARA Awa']);
    expect(el.querySelector('.cd-actions')?.textContent).toContain('Prévenu');
  });

  it('la touche 1 note « prévenu », passe au patient suivant et propose d’annuler', async () => {
    const { el, fixture, http, agenda } = await render(SECRETARY);

    press('1');
    const req = http.expectOne('/api/call-backs/1/attempt');
    expect(req.request.body).toEqual({ outcome: 'reached' });
    req.flush({ row: row(1, 'DIARRA Kadiatou', { done: true, outcome: 'reached', done_at: '10:02' }), counts: counts({ ready: 2, first: 'DRABO Seydou · RDV' }) });
    fixture.detectChanges();

    expect(text(el.querySelector('.cd-card') as HTMLElement)).toContain('DRABO Seydou');
    expect(text(el.querySelector('.cd-last') as HTMLElement)).toContain('DIARRA Kadiatou : prévenu.');
    expect(agenda.callbackCount()).toBe(2);           // la pastille du menu suit
    expect(el.querySelector('.cd-last button')?.textContent).toContain('Annuler');
  });

  it('un numéro erroné propose de corriger la fiche seulement à qui peut la modifier', async () => {
    const { el, fixture, http } = await render([...SECRETARY, Permission.DossierAdminModifier]);

    press('3');
    http.expectOne('/api/call-backs/1/attempt').flush({ row: row(1, 'DIARRA Kadiatou', { done: true, outcome: 'wrong_number' }), counts: counts({ ready: 2 }) });
    fixture.detectChanges();

    expect(el.querySelector('.cd-last a')?.getAttribute('href')).toBe('/patients/MED-000001/modifier');
  });

  it('« S » passe le patient en fin de file sans rien enregistrer', async () => {
    const { el, fixture, http } = await render(SECRETARY);

    press('s');
    fixture.detectChanges();

    http.expectNone('/api/call-backs/1/attempt');
    expect(text(el.querySelector('.cd-card') as HTMLElement)).toContain('DRABO Seydou');
    expect(Array.from(el.querySelectorAll('.cd-row:not(.cd-row--head) strong')).map((s) => s.textContent)).toEqual(['CAMARA Awa', 'DIARRA Kadiatou']);
  });

  it('les touches ne font rien pendant une saisie ni sans le droit de modifier l’agenda', async () => {
    const typing = await render(SECRETARY);
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }));
    typing.http.expectNone('/api/call-backs/1/attempt');
    input.remove();
  });

  it('en lecture seule : ni boutons d’issue, ni raccourcis', async () => {
    TestBed.resetTestingModule();
    const { el, http } = await render([Permission.AgendaVoir]);

    expect(el.querySelector('.cd-actions')).toBeNull();
    expect(text(el)).toContain('Lecture seule');
    press('1');
    http.expectNone('/api/call-backs/1/attempt');
  });

  it('dit combien d’appels dont le rendez-vous est passé ne sont plus proposés, et permet de les classer', async () => {
    const { el, fixture, http } = await render(SECRETARY, { counts: { past: 819 } });

    expect(text(el.querySelector('.cd-past') as HTMLElement)).toContain('819 appel(s) dont le rendez-vous est déjà passé');
    (el.querySelector('.cd-past button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(text(el)).toContain('Classer sans suite ?');
    (el.querySelector('app-confirm-modal .btn--primary') as HTMLButtonElement).click();
    http.expectOne('/api/call-backs/dismiss-past').flush({ dismissed: 819, counts: counts({ past: 0 }) });
    fixture.detectChanges();

    expect(el.querySelector('.cd-past')).toBeNull();
  });

  it('une file vide le dit simplement, et annonce les appels « pas de réponse » qui reviendront', async () => {
    const { el } = await render(SECRETARY, { rows: [], counts: { ready: 0, change: 0, later: 2, first: null } });

    expect(el.querySelector('.cd-card')).toBeNull();
    expect(text(el)).toContain('Personne à appeler maintenant.');
    expect(text(el)).toContain('2 appel(s) sans réponse reviendront');
  });

  it('un appel sans numéro exploitable n’a pas de lien tel:', async () => {
    const { el } = await render(SECRETARY, { rows: [row(1, 'SANS Numéro', { patient: { code: 'MED-000001', nom_complet: 'SANS Numéro', telephone: null } })], counts: { ready: 1 } });

    expect(el.querySelector('a.cd-tel')).toBeNull();
    expect(text(el.querySelector('.cd-card') as HTMLElement)).toContain('Aucun numéro exploitable');
  });
});
