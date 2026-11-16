import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PortalVisit, VisitStep } from '../data/portal-v2.model';
import { VISIT_REFRESH_MS, VisiteDuJourComponent, aheadText } from './visite-du-jour.component';

const step = (over: Partial<VisitStep>): VisitStep => ({ key: 'attente', label: 'Salle d’attente', state: 'active', since: '09:30', text: 'Le médecin va vous appeler.', where: 'Patientez en salle d’attente.', ahead: 2, called: false, bill: null, ...over });
const visit = (over: Partial<PortalVisit>): PortalVisit => ({ today: true, over: false, ticket: null, appointment: null, steps: [], generated_at: '10:00', ...over });

describe('VisiteDuJourComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<VisiteDuJourComponent>;
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(VisiteDuJourComponent);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
    vi.useRealTimers();
  });

  function answer(v: PortalVisit): void {
    http.expectOne('/api/portal/visit').flush(v);
    fixture.detectChanges();
  }

  it('un jour sans visite : rien à l’écran et aucun rafraîchissement', () => {
    const shown: boolean[] = [];
    fixture.componentInstance.shown.subscribe((s) => shown.push(s));
    answer(visit({ today: false }));

    expect(el().querySelector('.pt-visit')).toBeNull();
    expect(shown).toEqual([false]);
    vi.advanceTimersByTime(VISIT_REFRESH_MS * 3);
    http.expectNone('/api/portal/visit');
  });

  it('avant l’arrivée : l’heure et le médecin du rendez-vous du jour', () => {
    answer(visit({ appointment: { time: '10:30', doctor: 'Dr Keïta', specialty: 'Médecine générale' } }));

    expect(el().querySelector('.pt-visit__appt')?.textContent).toContain('10:30');
    expect(el().querySelector('.pt-visit__appt')?.textContent).toContain('Dr Keïta');
    expect(el().querySelector('.pt-visit__steps')).toBeNull();
  });

  it('l’étape en cours porte la consigne, le lieu et le nombre de personnes avant ; une étape faite n’a que son heure', () => {
    answer(visit({ steps: [step({ key: 'accueil', label: 'Accueil', state: 'done', since: '09:10', text: null, where: null, ahead: null }), step({})] }));

    const steps = el().querySelectorAll('.pt-visit__step');
    expect(steps).toHaveLength(2);
    expect(steps[0].getAttribute('aria-current')).toBeNull();
    expect(steps[0].querySelector('.pt-visit__ahead')).toBeNull();
    expect(steps[1].getAttribute('aria-current')).toBe('step');
    expect(steps[1].querySelector('.pt-visit__ahead')?.textContent).toBe('2 personnes avant vous');
    expect(steps[1].textContent).toContain('Patientez en salle d’attente.');
    expect(el().querySelector('[role=status]')?.textContent).toBe('Salle d’attente : 2 personnes avant vous');
    expect(el().querySelector('a.pt-btn')).toBeNull();
  });

  it('le bouton de paiement n’existe qu’avec une facture, et mène à cette facture', () => {
    answer(visit({ steps: [step({ key: 'caisse', label: 'Caisse', ahead: 0, bill: 'FAC-0211-0007' })] }));

    expect(el().querySelector('a.pt-btn')?.getAttribute('href')).toBe('/portail/factures/FAC-0211-0007');
    expect(el().querySelector('.pt-visit__ahead')?.textContent).toContain('bientôt votre tour');
  });

  it('pendant la visite le guide se rafraîchit ; visite terminée, il s’arrête', () => {
    answer(visit({ steps: [step({})] }));
    vi.advanceTimersByTime(VISIT_REFRESH_MS);
    answer(visit({ over: true, steps: [step({ state: 'done', text: null, where: null, ahead: null })] }));

    expect(el().querySelector('.pt-visit__over')).not.toBeNull();
    vi.advanceTimersByTime(VISIT_REFRESH_MS * 3);
    http.expectNone('/api/portal/visit');
  });

  it('une panne passagère garde le dernier état affiché', () => {
    answer(visit({ steps: [step({})] }));
    vi.advanceTimersByTime(VISIT_REFRESH_MS);
    http.expectOne('/api/portal/visit').flush(null, { status: 500, statusText: 'Erreur' });
    fixture.detectChanges();

    expect(el().querySelector('.pt-visit__ahead')?.textContent).toBe('2 personnes avant vous');
  });

  it('le rang se dit sans promettre de durée', () => {
    answer(visit({ today: false }));
    expect([aheadText(0), aheadText(1), aheadText(4)]).toEqual(['Personne avant vous : c’est bientôt votre tour.', '1 personne avant vous', '4 personnes avant vous']);
  });
});
