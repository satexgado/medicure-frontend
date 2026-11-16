import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DISPLAY_KEY_STORAGE, DISPLAY_REFRESH_MS, SalleComponent } from './salle.component';

const KEY = 'a'.repeat(64);

describe('Écran de la salle d’attente', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<SalleComponent>;
  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;

  function open(hash = ''): void {
    history.replaceState(null, '', `/salle${hash}`);
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SalleComponent);
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.removeItem(DISPLAY_KEY_STORAGE);
  });

  afterEach(() => {
    fixture.destroy();
    http.verify();
    vi.useRealTimers();
    localStorage.removeItem(DISPLAY_KEY_STORAGE);
    history.replaceState(null, '', '/');
  });

  it('sans clé d’écran : « Écran non autorisé », et aucun appel au serveur', () => {
    open();
    expect(el().textContent).toContain('Écran non autorisé');
    vi.advanceTimersByTime(DISPLAY_REFRESH_MS * 2);
    http.expectNone(() => true);
  });

  it('la clé vient du fragment de l’adresse, en est retirée aussitôt, reste sur l’appareil et part en en-tête', () => {
    open(`#${KEY}`);
    expect(location.hash).toBe('');
    expect(localStorage.getItem(DISPLAY_KEY_STORAGE)).toBe(KEY);

    const req = http.expectOne('/api/display/calls');
    expect(req.request.headers.get('X-Display-Key')).toBe(KEY);
    expect(req.request.urlWithParams).not.toContain(KEY);
    req.flush({ now: '10:03', current: { number: '002', destination: 'Caisse', at: '10:03' }, recent: [{ number: '001', destination: 'Consultation · Dr Keïta', at: '10:00' }] });
    fixture.detectChanges();

    expect(el().querySelector('.salle__number')?.textContent).toBe('002');
    expect(el().querySelector('.salle__dest')?.textContent).toBe('Caisse');
    expect(el().querySelectorAll('.salle__row')).toHaveLength(1);
  });

  it('sans appel en cours, l’écran dit de garder son ticket ; il se relit toutes les 5 secondes', () => {
    localStorage.setItem(DISPLAY_KEY_STORAGE, KEY);
    open();
    http.expectOne('/api/display/calls').flush({ now: '10:00', current: null, recent: [] });
    fixture.detectChanges();
    expect(el().querySelector('.salle__idle')).not.toBeNull();

    vi.advanceTimersByTime(DISPLAY_REFRESH_MS);
    http.expectOne('/api/display/calls').flush({ now: '10:00', current: { number: '007', destination: 'Pharmacie', at: '10:00' }, recent: [] });
    fixture.detectChanges();
    expect(el().querySelector('.salle__number')?.textContent).toBe('007');
  });

  it('clé révoquée (401) : la clé est oubliée et l’écran ne montre plus rien ; une panne garde l’affichage', () => {
    localStorage.setItem(DISPLAY_KEY_STORAGE, KEY);
    open();
    http.expectOne('/api/display/calls').flush({ now: '10:00', current: { number: '007', destination: 'Pharmacie', at: '10:00' }, recent: [] });
    vi.advanceTimersByTime(DISPLAY_REFRESH_MS);
    http.expectOne('/api/display/calls').flush(null, { status: 500, statusText: 'Erreur' });
    fixture.detectChanges();
    expect(el().querySelector('.salle__number')?.textContent).toBe('007');
    expect(el().querySelector('.salle__lost')).not.toBeNull();

    vi.advanceTimersByTime(DISPLAY_REFRESH_MS);
    http.expectOne('/api/display/calls').flush({ message: 'Écran non autorisé.' }, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    expect(el().textContent).toContain('Écran non autorisé');
    expect(el().querySelector('.salle__number')).toBeNull();
    expect(localStorage.getItem(DISPLAY_KEY_STORAGE)).toBeNull();
  });
});
