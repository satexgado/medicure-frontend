import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/services/auth.service';
import { ClaimBatchView, ClaimsOverview, ExpenseRow } from './data/accounting.model';
import { FournisseursComponent } from './fournisseurs/fournisseurs.component';
import { RapprochementsComponent } from './rapprochements/rapprochements.component';
import { currentMonth, shiftMonth } from './synthese/synthese.component';
import { TiersPayantsComponent } from './tiers-payants/tiers-payants.component';

const permit = (permissions: string[]) => ({ provide: AuthService, useValue: { hasPermission: (p: string) => permissions.includes(p) } });
const setup = (permissions: string[]) => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), permit(permissions)] });

const invoice = (over: Partial<ExpenseRow>): ExpenseRow => ({
  id: 1, code: 'DEP-0211-0001', date: '02/11/2026', label: 'Facture électricité', supplier: 'EDM SA', reference: null, category: 'Énergie', amount: 845000, paid: 0, remaining: 845000,
  due: '15/11/2026', due_late: false, status: 'À payer', has_attachment: true, attachment_name: 'f.pdf', payments: [], ...over,
});

describe('calendrier comptable', () => {
  it('décale un mois sans passer par un fuseau horaire', () => {
    expect(shiftMonth('2026-11', -1)).toBe('2026-10');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(currentMonth()).toMatch(/^\d{4}-(0[1-9]|1[0-2])$/);
  });
});

describe('FournisseursComponent', () => {
  let http: HttpTestingController;
  let page: { start: (s: ExpenseRow) => void; amount: { set: (v: string) => void }; valid: () => boolean; open: () => number; owed: () => number; pay: () => void; canPay: () => boolean };

  function open(permissions: string[], rows: ExpenseRow[]) {
    setup(permissions);
    http = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(FournisseursComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/accounting/suppliers').flush(rows);
    http.expectOne('/api/accounting/export/options').flush({ payment_modes: ['Virement', 'Espèces'] });   // modes servis par le serveur
  }

  afterEach(() => http.verify());

  it('résume le nombre de factures à régler et le total dû, sans compter les factures soldées', () => {
    open([], [invoice({}), invoice({ id: 2, remaining: 0, status: 'Payée' }), invoice({ id: 3, remaining: 312000, amount: 612000, paid: 300000, status: 'Partiel' })]);
    expect(page.open()).toBe(2);
    expect(page.owed()).toBe(845000 + 312000);
  });

  it('un règlement dépasse jamais le reste dû et ne peut pas être nul', () => {
    open(['comptabilite.modifier'], [invoice({})]);
    page.start(invoice({ remaining: 96000 }));
    expect(page.valid()).toBe(true);   // pré-rempli avec le reste dû
    page.amount.set('96 001');
    expect(page.valid()).toBe(false);
    page.amount.set('0');
    expect(page.valid()).toBe(false);
    page.amount.set('46 000');
    expect(page.valid()).toBe(true);
  });

  it('envoie le montant, le mode et la référence puis recharge la liste', () => {
    open(['comptabilite.modifier'], [invoice({ remaining: 96000 })]);
    page.start(invoice({ id: 5, remaining: 96000 }));
    page.amount.set('46 000');
    page.pay();
    const req = http.expectOne('/api/accounting/expenses/5/payments');
    expect(req.request.body).toEqual({ amount: 46000, mode: 'Virement', reference: null });
    req.flush(invoice({ id: 5 }));
    http.expectOne('/api/accounting/suppliers').flush([]);
  });

  it('le bouton de paiement n’existe qu’avec le droit de modifier', () => {
    open(['comptabilite.voir'], []);
    expect(page.canPay()).toBe(false);
  });
});

const batch = (): ClaimBatchView => ({
  id: 7, code: 'BOR-0211-0007', organism: 'INPS', period: '2026-11', total: 100000, status: 'Envoyé', sent: '02/11/2026', settled_amount: null,
  claims: [{ id: 1, invoice: 'FAC-1', patient: 'A', amount: 60000, reason: null }, { id: 2, invoice: 'FAC-2', patient: 'B', amount: 40000, reason: null }],
});
const OVERVIEW: ClaimsOverview = { organisms: [], rejects: [], batches: [batch()], periods: [] };

describe('TiersPayantsComponent (règlement d’un bordereau)', () => {
  let http: HttpTestingController;
  let page: { startSettle: (b: ClaimBatchView) => void; toggle: (id: number, on: boolean) => void; reason: (id: number, t: string) => void; expected: () => number; received: { set: (v: string) => void }; settle: () => void; rejected: () => Record<number, string> };

  beforeEach(() => {
    setup(['comptabilite.modifier']);
    http = TestBed.inject(HttpTestingController);
    page = TestBed.createComponent(TiersPayantsComponent).componentInstance as unknown as typeof page;
    http.expectOne('/api/accounting/claims').flush(OVERVIEW);
  });

  afterEach(() => http.verify());

  it('le montant attendu exclut les lignes rejetées', () => {
    page.startSettle(batch());
    expect(page.expected()).toBe(100000);
    page.toggle(2, true);
    expect(page.expected()).toBe(60000);
    page.toggle(2, false);
    expect(page.expected()).toBe(100000);
    expect(page.rejected()).toEqual({});
  });

  it('envoie le montant reçu et les motifs de rejet par ligne', () => {
    page.startSettle(batch());
    page.toggle(2, true);
    page.reason(2, 'Prise en charge expirée');
    page.settle();
    const req = http.expectOne('/api/accounting/claims/batches/7/settle');
    expect(req.request.body).toEqual({ received: 60000, reference: null, rejects: { 2: 'Prise en charge expirée' } });
    req.flush(OVERVIEW);
  });
});

describe('RapprochementsComponent', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<RapprochementsComponent>>;
  let page: { openTransfer: () => void; editTransfer: (p: object) => void; transferOk: () => boolean; account: { set: (v: string) => void }; justify: (k: string, t: string) => void };

  beforeEach(() => {
    setup(['comptabilite.voir', 'comptabilite.creer', 'comptabilite.modifier']);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RapprochementsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/accounting/reconciliation').flush({ account: 'caisse', accounts: {}, period: { code: '2026-11', label: 'Novembre 2026' }, rows: [], summary: { lines: 0, to_justify: 0, gap: 0 }, balance: 0, statements: [], transfers: [] });
    page = fixture.componentInstance as unknown as typeof page;
  });

  afterEach(() => http.verify());

  it('un transfert exige deux comptes différents et un montant', () => {
    page.openTransfer();
    expect(page.transferOk()).toBe(false);   // montant vide
    page.editTransfer({ amount: '50 000' });
    expect(page.transferOk()).toBe(true);
    page.editTransfer({ to: 'caisse' });
    expect(page.transferOk()).toBe(false);   // même compte
  });

  it('une justification trop courte n’est jamais envoyée', () => {
    page.justify('s1', 'ab');
    http.expectNone((r) => r.url === '/api/accounting/reconciliation/notes');
  });

  it('changer de compte recharge le rapprochement du compte choisi', () => {
    page.account.set('banque');
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === '/api/accounting/reconciliation');
    expect(req.request.params.get('account')).toBe('banque');
    req.flush({ account: 'banque', accounts: {}, period: { code: '2026-11', label: 'Novembre 2026' }, rows: [], summary: { lines: 0, to_justify: 0, gap: 0 }, balance: 0, statements: [], transfers: [] });
  });
});
