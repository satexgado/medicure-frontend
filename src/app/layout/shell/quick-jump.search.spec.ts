import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService, AuthUser } from '../../core/services/auth.service';
import { PatientDrawerService } from '../../shared/patient-drawer/patient-drawer.service';
import { RecentPatientsService } from '../../shared/patient-drawer/recent-patients.service';
import { QuickJumpComponent } from './quick-jump.component';
import { SearchPatient, SearchResult } from './search/universal-search.service';

const user = (permissions: Permission[]): AuthUser => ({
  id: 9, name: 'Test', login: 'test', fonction: null, service: null, roles: ['Rôle libre'],
  permissions, full_access: false, must_change_password: false, mfa_required: false, is_practitioner: false,
});

const patient = (over: Partial<SearchPatient> = {}): SearchPatient => ({
  code: 'MED-002290', name: 'CISSÉ Seydou', sexe: 'M', age: 41, last_visit: null, ticket: '001', phone: '65 33 01 88',
  where: { label: 'Accueil · constantes', since: '08:38' }, ...over,
});
const result = (q: string, over: Partial<SearchResult> = {}): SearchResult => ({ q, patients: [patient()], more: false, documents: [], ...over });

async function setup(permissions: Permission[]) {
  vi.useFakeTimers();
  TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()] });
  const auth = TestBed.inject(AuthService);
  const http = TestBed.inject(HttpTestingController);
  const boot = auth.bootstrapSession();
  http.expectOne('/api/me').flush(user(permissions));
  await boot;
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(QuickJumpComponent);
  const closed = vi.fn();
  fixture.componentInstance.closed.subscribe(closed);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const input = el.querySelector<HTMLInputElement>('input')!;
  const type = (value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const key = (k: string, init: KeyboardEventInit = {}) => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: k, ...init }));
    fixture.detectChanges();
  };
  /** Laisse passer le délai de frappe, puis répond à la recherche en attente. */
  const answer = (q: string, body: SearchResult | { status: number }) => {
    vi.advanceTimersByTime(250);
    const req = http.expectOne((r) => r.url === '/api/search' && r.params.get('q') === q);
    if ('patients' in body) req.flush(body);
    else req.flush({ message: 'x' }, { status: body.status, statusText: 'err' });
    fixture.detectChanges();
  };
  const rows = () => Array.from(el.querySelectorAll('[role="option"]')).map((n) => (n.textContent ?? '').replace(/\s+/g, ' ').trim());
  return { http, fixture, el, type, key, answer, rows, closed, navigate };
}

afterEach(() => {
  vi.useRealTimers();
  TestBed.inject(RecentPatientsService).clear();
});

describe('Recherche universelle (Ctrl K)', () => {
  it('cherche un patient après le délai de frappe et montre numéro du jour, étape en cours, identifiant et téléphone', async () => {
    const t = await setup([Permission.DossierAdminVoir, Permission.AgendaVoir]);
    t.type('cis');
    vi.advanceTimersByTime(100);
    t.http.expectNone('/api/search?q=cis'); // pas de requête à chaque lettre
    t.answer('cis', result('cis'));
    const first = t.rows()[0];
    expect(first).toContain('CISSÉ Seydou');
    expect(first).toContain('N° 001');
    expect(first).toContain('Accueil · constantes · 08:38');
    expect(first).toContain('MED-002290');
    expect(first).toContain('65 33 01 88');
    expect(t.el.querySelector('.qj__head')?.textContent).toContain('Patients');
  });

  it('une saisie trop courte, ou un profil sans droit sur les patients, ne contacte pas le serveur', async () => {
    const t = await setup([Permission.DossierAdminVoir]);
    t.type('c');
    vi.advanceTimersByTime(500);
    t.http.expectNone((r) => r.url === '/api/search');

    TestBed.resetTestingModule();
    const u = await setup([Permission.RhVoir]);
    u.type('cisse');
    vi.advanceTimersByTime(500);
    u.http.expectNone((r) => r.url === '/api/search');
    expect(u.el.querySelector<HTMLInputElement>('input')!.placeholder).toContain('écran'); // « Aller à… »
  });

  it('Entrée ouvre la fiche rapide du patient, sans quitter l\'écran', async () => {
    const t = await setup([Permission.DossierAdminVoir]);
    const drawer = TestBed.inject(PatientDrawerService);
    t.type('cis');
    t.answer('cis', result('cis'));
    t.key('Enter');
    expect(drawer.target()).toEqual({ code: 'MED-002290', name: 'CISSÉ Seydou' });
    expect(t.closed).toHaveBeenCalled();
    expect(t.navigate).not.toHaveBeenCalled();
  });

  it('Maj + Entrée ouvre le dossier : médical si on le lit, sinon la fiche, sinon l\'écran de soins', async () => {
    const run = async (perms: Permission[]) => {
      TestBed.resetTestingModule();
      const t = await setup(perms);
      t.type('cis');
      t.answer('cis', result('cis'));
      t.key('Enter', { shiftKey: true });
      return t.navigate.mock.calls[0];
    };
    expect(await run([Permission.DossierMedicalVoir, Permission.DossierAdminVoir])).toEqual([['/medecin/patient', 'MED-002290'], { queryParams: undefined }]);
    expect(await run([Permission.DossierAdminVoir])).toEqual([['/patients', 'MED-002290'], { queryParams: undefined }]);
    expect(await run([Permission.PrescriptionsSoinsVoir])).toEqual([['/infirmier/patient', 'MED-002290'], { queryParams: { from: 'recherche' } }]);
    // Tout autre profil de la recherche (caisse, laboratoire, pharmacie…) arrive sur l'Historique, la vue ouverte à tous.
    expect(await run([Permission.CaisseVoir])).toEqual([['/patients', 'MED-002290', 'historique'], { queryParams: undefined }]);
  });

  it('n\'ouvre jamais « à l\'aveugle » un résultat qui date de la lettre d\'avant', async () => {
    const t = await setup([Permission.DossierAdminVoir]);
    const drawer = TestBed.inject(PatientDrawerService);
    t.type('cis');
    t.answer('cis', result('cis'));
    t.type('cisse d'); // la saisie a changé : la réponse affichée est celle de « cis »
    expect(t.el.querySelector('.qj__item--stale')).not.toBeNull();
    t.key('Enter');
    expect(drawer.target()).toBeNull();
    expect(t.el.querySelector('.qj__notice')?.textContent).toContain('Recherche en cours');
    t.answer('cisse d', result('cisse d'));
    expect(t.el.querySelector('.qj__item--stale')).toBeNull();
    t.key('Enter');
    expect(drawer.target()?.code).toBe('MED-002290');
  });

  it('une facture ou une demande d\'analyses saisie par son code mène à son écran', async () => {
    const t = await setup([Permission.CaisseVoir]);
    t.type('FAC-9200');
    t.answer('FAC-9200', result('FAC-9200', {
      patients: [], documents: [{ kind: 'invoice', code: 'FAC-9200-0001', patient: 'SIDIBÉ Awa', patient_code: 'MED-000001', note: 'À encaisser' }],
    }));
    expect(t.rows()[0]).toContain('FAC-9200-0001');
    expect(t.rows()[0]).toContain('À encaisser');
    t.key('Enter');
    expect(t.navigate).toHaveBeenCalledWith(['/caisse/jour'], { queryParams: { facture: 'FAC-9200-0001' } });

    TestBed.resetTestingModule();
    const l = await setup([Permission.LaboratoireVoir]);
    l.type('DEM-1');
    l.answer('DEM-1', result('DEM-1', { patients: [], documents: [{ kind: 'lab', code: 'DEM-1', patient: 'X Y', patient_code: null, note: 'Validé' }] }));
    l.key('Enter');
    expect(l.navigate).toHaveBeenCalledWith(['/laboratoire/suivi'], { queryParams: { demande: 'DEM-1' } });
  });

  it('propose de créer le dossier quand aucun patient ne répond (droit de création), et de tout voir quand il y en a plus', async () => {
    const t = await setup([Permission.DossierAdminVoir, Permission.DossierAdminCreer]);
    t.type('Zzyxw');
    t.answer('Zzyxw', result('Zzyxw', { patients: [] }));
    const create = t.rows().find((r) => r.includes('Créer le dossier'));
    expect(create).toContain('« Zzyxw »');
    t.key('Enter');
    expect(t.navigate).toHaveBeenCalledWith(['/patients/nouveau'], { queryParams: { nom: 'Zzyxw' } });

    TestBed.resetTestingModule();
    const m = await setup([Permission.DossierAdminVoir]);
    m.type('mouchoir');
    m.answer('mouchoir', result('mouchoir', { more: true }));
    expect(m.rows().some((r) => r.includes('Créer le dossier'))).toBe(false); // un patient existe, et pas de droit de création
    const all = m.rows().find((r) => r.includes('Voir tous les patients'));
    expect(all).toBeDefined();
    m.key('ArrowDown');
    m.key('Enter');
    expect(m.navigate).toHaveBeenCalledWith(['/patients'], { queryParams: { q: 'mouchoir' } });
  });

  it('ne propose pas de créer un dossier pour une saisie qui est un numéro, un code ou un téléphone', async () => {
    const t = await setup([Permission.DossierAdminVoir, Permission.DossierAdminCreer]);
    for (const q of ['70 12 34 56', '#42', 'FAC-0001', 'MED-000012']) {
      t.type(q);
      t.answer(q.trim(), result(q.trim(), { patients: [] }));
      expect(t.rows().some((r) => r.includes('Créer le dossier'))).toBe(false);
    }
  });

  it('une panne du serveur le dit, sans bloquer l\'accès aux écrans', async () => {
    const t = await setup([Permission.DossierAdminVoir, Permission.CaisseVoir]);
    t.type('caisse');
    t.answer('caisse', { status: 500 });
    expect(t.el.querySelector('.qj__status--bad')?.textContent).toContain('indisponible');
    expect(t.rows().some((r) => r.includes('À encaisser') || r.includes('Journée') || r.includes('Opérations'))).toBe(true);
    t.key('Enter'); // un écran reste ouvrable
    expect(t.closed).toHaveBeenCalled();
  });

  it('avant la première lettre : les patients ouverts pendant la session, puis les écrans', async () => {
    const t = await setup([Permission.DossierAdminVoir]);
    TestBed.inject(RecentPatientsService).remember('MED-000001', 'SIDIBÉ Awa');
    t.fixture.detectChanges();
    expect(t.el.querySelector('.qj__head')?.textContent).toContain('Patients récents');
    expect(t.rows()[0]).toContain('SIDIBÉ Awa');
    t.key('Enter');
    expect(TestBed.inject(PatientDrawerService).target()?.code).toBe('MED-000001');
  });
});

describe('RecentPatientsService', () => {
  it('garde les plus récents d\'abord, sans doublon, 6 au plus, et se vide', () => {
    const s = TestBed.inject(RecentPatientsService);
    for (let i = 1; i <= 8; i++) s.remember(`MED-00000${i}`, `Patient ${i}`);
    s.remember('MED-000005', 'Patient 5');
    expect(s.list().map((p) => p.code)).toEqual(['MED-000005', 'MED-000008', 'MED-000007', 'MED-000006', 'MED-000004', 'MED-000003']);
    s.remember('', 'sans code');
    expect(s.list()).toHaveLength(6);
    s.clear();
    expect(s.list()).toEqual([]);
  });
});
