import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { PatientDrawerService } from '../../shared/patient-drawer/patient-drawer.service';
import { FlowBoard, FlowChip, FlowLane } from './flow.model';
import { FlowStore } from './flow.store';
import { ParcoursComponent } from './parcours.component';

const chip = (over: Partial<FlowChip> = {}): FlowChip => ({ patient_code: 'MED-003187', name: 'SANGARÉ K.', sex: 'F', age: 34, since: '09:40', minutes: 20, late: false, hint: 'règlement', kind: null, ref: null, state: null, ticket: null, called_at: null, ...over });
const lane = (key: string, label: string, mine: boolean, chips: FlowChip[], delay: number | null = 15): FlowLane => ({
  key, label, delay, mine, callable: false, stale: 0, count: chips.length, oldest: Math.max(0, ...chips.map((c) => c.minutes)), late: chips.filter((c) => c.late).length, chips,
});

const BOARD: FlowBoard = {
  generated_at: '10:00',
  lanes: [
    lane('attente', 'Attente médecin', false, [chip({ patient_code: 'MED-001042', name: 'DIALLO B.', hint: null, minutes: 8 })], 30),
    lane('examens', 'Examens', false, [chip({ hint: 'analyses', minutes: 35 })], 60),
    lane('caisse', 'Caisse', true, [chip({ minutes: 28, late: true }), chip({ patient_code: null, name: 'Inconnu', hint: 'à trier', minutes: 4 })]),
  ],
  bottleneck: { key: 'caisse', label: 'Caisse', average: 28, delay: 15 },
  next_on: false, next: [],
};

function setup(perms: Permission[], board: FlowBoard | { status: number } = BOARD) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { user: () => null, hasPermission: (p: Permission) => perms.includes(p) } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const f = TestBed.createComponent(ParcoursComponent);
  f.detectChanges();
  const req = http.expectOne('/api/flow');
  if ('status' in board) req.flush({ message: 'x' }, { status: board.status, statusText: 'err' });
  else req.flush(board);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, http };
}

describe('Parcours : « Qui est où ? »', () => {
  it('ouvre en grand les voies où la personne agit et masque les autres derrière « Mes voies »', () => {
    const { el } = setup([Permission.CaisseVoir, Permission.CaisseCreer]);
    const lanes = Array.from(el.querySelectorAll('.fl__lane')).map((l) => l.getAttribute('aria-label'));
    expect(lanes).toEqual(['Caisse']);
    expect(el.querySelectorAll('.fl__chip')).toHaveLength(2);
    expect(el.querySelector('.fl__lane--mine')).not.toBeNull();
  });

  it('« Tout l’établissement » montre les autres couloirs, compacts (nombre et plus ancienne attente), qui se déplient', () => {
    const { f, el } = setup([Permission.CaisseVoir, Permission.CaisseCreer]);
    Array.from(el.querySelectorAll<HTMLButtonElement>('.segmented button')).find((b) => b.textContent?.includes('Tout'))!.click();
    f.detectChanges();
    const exam = Array.from(el.querySelectorAll('.fl__lane')).find((l) => l.getAttribute('aria-label') === 'Examens')!;
    expect(exam.classList).toContain('fl__lane--compact');
    expect(exam.textContent).toContain('Plus ancien : 35 min');
    exam.querySelector<HTMLButtonElement>('.fl__title')!.click();
    f.detectChanges();
    expect(exam.querySelectorAll('.fl__chip')).toHaveLength(1);
  });

  it('sans aucune voie à soi (direction, consultation seule), tout l’établissement s’affiche d’emblée sans bascule', () => {
    const board = { ...BOARD, lanes: BOARD.lanes.map((l) => ({ ...l, mine: false })) };
    const { el } = setup([Permission.CaisseVoir], board);
    expect(el.querySelector('.segmented')).toBeNull();
    expect(el.querySelectorAll('.fl__lane')).toHaveLength(3);
  });

  it('une attente au-delà du délai passe en rouge et le goulot du moment est annoncé', () => {
    const { el } = setup([Permission.CaisseVoir, Permission.CaisseCreer]);
    expect(el.querySelector('.fl__chip--late')?.textContent).toContain('28 min');
    expect(el.textContent).toContain('Goulot du moment : Caisse');
    expect(el.textContent).toContain('28 min d’attente en moyenne');
  });

  it('survoler un patient éclaire ses pastilles de tous les couloirs ; un clic ouvre la fiche rapide ; l’identité inconnue n’ouvre rien', () => {
    const { f, el } = setup([Permission.CaisseVoir, Permission.CaisseCreer, Permission.AgendaVoir]);
    Array.from(el.querySelectorAll<HTMLButtonElement>('.segmented button')).find((b) => b.textContent?.includes('Tout'))!.click();
    f.detectChanges();
    el.querySelectorAll<HTMLButtonElement>('.fl__title').forEach((b) => b.click());
    f.detectChanges();
    const same = Array.from(el.querySelectorAll<HTMLButtonElement>('.fl__chip')).filter((c) => c.textContent?.includes('SANGARÉ'));
    expect(same.length).toBe(2); // examens + caisse
    same[0].parentElement!.dispatchEvent(new Event('mouseenter'));
    f.detectChanges();
    expect(el.querySelectorAll('.fl__chip--hl')).toHaveLength(2);

    const open = vi.spyOn(TestBed.inject(PatientDrawerService), 'open');
    same[0].click();
    expect(open).toHaveBeenCalledWith('MED-003187', 'SANGARÉ K.');
    // Identité inconnue sans cible d'action (voir le test des pastilles ci-dessous) : rien à ouvrir, pas de fiche rapide.
    const unknown = Array.from(el.querySelectorAll<HTMLButtonElement>('.fl__chip')).find((c) => c.textContent?.includes('Inconnu'))!;
    open.mockClear();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true); // la caisse n'a pas de cible de test ici
    unknown.click();
    expect(open).not.toHaveBeenCalled();
  });

  it('une panne se dit avec « Réessayer », un profil sans droit de lecture reçoit une phrase claire (pas une panne)', () => {
    const down = setup([Permission.CaisseVoir], { status: 500 });
    expect(down.el.textContent).toContain('n’a pas pu être chargé');
    expect(down.el.textContent).toContain('Réessayer');
    TestBed.resetTestingModule();
    const denied = setup([Permission.CaisseVoir], { status: 403 });
    expect(denied.el.textContent).toContain('ne peut lire aucune étape');
    expect(TestBed.inject(FlowStore).failed()).toBe(false);
  });
});

describe('Parcours : les passages anciens ne sont pas une attente', () => {
  it('annonce les passages anciens à clôturer, hors du goulot, avec le plafond du serveur', () => {
    const old: FlowBoard = { ...BOARD, stale_minutes: 480, lanes: [{ ...lane('caisse', 'Caisse', true, [chip({ minutes: 20, late: true }), chip({ patient_code: 'MED-001042', name: 'KONÉ A.', minutes: 1500 })]), stale: 1 }] };
    const { el } = setup([Permission.CaisseVoir, Permission.CaisseCreer], old);
    const note = el.querySelector('.notice[role="note"]');
    expect(note?.textContent).toContain('1 passage ancien à clôturer');
    expect(note?.textContent).toContain('plus de 8 h');
  });

  it('sans passage ancien, aucune mention', () => {
    const { el } = setup([Permission.CaisseVoir, Permission.CaisseCreer]);
    expect(el.querySelector('.notice[role="note"]')).toBeNull();
  });
});

describe('Parcours : cliquer une pastille mène à l’action de l’étape', () => {
  const URG: FlowBoard = {
    generated_at: '10:00', bottleneck: null, next_on: false, next: [],
    lanes: [
      lane('urgences', 'Urgences', true, [chip({ patient_code: null, name: 'SANOGO M.', hint: 'niveau 5', ref: '7', minutes: 40, late: true })], null),
      lane('caisse', 'Caisse', true, [chip({ minutes: 28 })]),
    ],
  };

  it('une pastille d’urgences sans dossier ouvre la visite (elle n’est plus grisée)', () => {
    const { f, el } = setup([Permission.UrgencesVoir, Permission.UrgencesModifier], URG);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const urg = Array.from(el.querySelectorAll<HTMLButtonElement>('.fl__chip')).find((c) => c.textContent?.includes('SANOGO'))!;
    expect(urg.disabled).toBe(false);
    expect(urg.title).toContain('visite aux urgences');
    expect(urg.textContent).toContain('Ouvrir la visite');
    urg.click();
    f.detectChanges();
    expect(navigate).toHaveBeenCalledWith(['/urgences/visite', '7'], { queryParams: undefined });
  });

  it('sur une voie « à moi », le verbe est écrit sur la pastille ; le corps fait l’action, l’icône ouvre la fiche rapide', () => {
    const { el } = setup([Permission.CaisseVoir, Permission.CaisseCreer], URG);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const open = vi.spyOn(TestBed.inject(PatientDrawerService), 'open');
    const main = el.querySelector<HTMLButtonElement>('.fl__lane[aria-label="Caisse"] .fl__chip')!;
    expect(main.textContent).toContain('Encaisser');
    main.click();
    expect(navigate).toHaveBeenCalledWith(['/caisse/jour'], { queryParams: undefined });
    el.querySelector<HTMLButtonElement>('.fl__lane[aria-label="Caisse"] .fl__card')!.click();
    expect(open).toHaveBeenCalledWith('MED-003187', 'SANGARÉ K.');
  });

  it('sans droit d’agir à l’étape, la pastille retombe sur la fiche rapide (consultation) et ne porte pas de verbe', () => {
    const { el } = setup([Permission.AgendaVoir], { ...URG, lanes: [lane('pharmacie', 'Pharmacie', true, [chip({ hint: 'ordonnance' })], 20)] });
    const open = vi.spyOn(TestBed.inject(PatientDrawerService), 'open');
    const main = el.querySelector<HTMLButtonElement>('.fl__chip')!;
    expect(main.textContent).not.toContain('Délivrer');
    expect(el.querySelector('.fl__card')).toBeNull();
    main.click();
    expect(open).toHaveBeenCalledWith('MED-003187', 'SANGARÉ K.');
  });
});

describe('FlowStore', () => {
  it('ne fait aucun appel quand la personne n’a aucun droit de lecture d’une station', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { user: () => null, hasPermission: () => false } }] });
    const http = TestBed.inject(HttpTestingController);
    const store = TestBed.inject(FlowStore);
    store.load();
    http.expectNone('/api/flow');
    expect(store.canEnter()).toBe(false);
  });
});