import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../../core/services/auth.service';
import { ErMatch, ErOptions } from '../data/er.model';
import { ArriveeDrawerComponent } from './arrivee-drawer.component';

const OPTIONS: ErOptions = {
  motifs: ['Fièvre', 'Malaise'], arrival_modes: ['Famille', 'Pompiers'], age_labels: ['~40 ans'], sexes: { M: 'Homme', F: 'Femme' }, levels: [],
};
const MATCH: ErMatch = { code: 'MED-003982', name: 'KONÉ Adama', age: 41, sex: 'M', has_allergy: true };

function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: AuthService, useValue: { user: () => ({ id: 1, name: 'A. Diarra' }) } }] });
  const http = TestBed.inject(HttpTestingController);
  const f = TestBed.createComponent(ArriveeDrawerComponent);
  f.detectChanges();
  http.expectOne('/api/er/options').flush(OPTIONS);
  f.detectChanges();
  const events = { saved: [] as { triage: boolean }[], closed: 0 };
  f.componentInstance.saved.subscribe((e) => events.saved.push(e));
  f.componentInstance.closed.subscribe(() => events.closed++);
  const el = f.nativeElement as HTMLElement;
  const button = (label: string) => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label))!;
  return { f, http, el, events, button };
}

describe('Tiroir d’arrivée aux urgences', () => {
  it('annonce l’heure et la personne qui enregistre, et n’exige aucun champ', () => {
    const { el, http, button, events } = setup();
    expect(el.textContent).toContain('enregistrée par A. Diarra');
    button('Enregistrer et trier').click();
    const req = http.expectOne('/api/er/visits');
    expect(req.request.body).toEqual({});
    req.flush({ id: 9, code: 'URG-1111-0009' });
    expect(events.saved).toEqual([{ visit: { id: 9, code: 'URG-1111-0009' }, triage: true }]);
  });

  it('« Enregistrer seulement » n’ouvre pas le triage', () => {
    const { http, button, events } = setup();
    button('Enregistrer seulement').click();
    http.expectOne('/api/er/visits').flush({ id: 10 });
    expect(events.saved[0].triage).toBe(false);
  });

  it('un dossier existant choisi rattache le passage d’emblée (pas de doublon) et porte la pastille Allergie', () => {
    const { f, http, el, button } = setup();
    button('Identité connue').click();
    (f.componentInstance as unknown as { matches: { set(v: ErMatch[]): void } }).matches.set([MATCH]);
    f.detectChanges();
    expect(el.textContent).toContain('Choisir évite un doublon');
    expect(el.textContent).toContain('Allergie');
    el.querySelector<HTMLButtonElement>('.ad__match')!.click();
    f.detectChanges();
    button('Malaise').click();
    button('Enregistrer et trier').click();
    const req = http.expectOne('/api/er/visits');
    expect(req.request.body).toEqual({ patient: 'MED-003982', motif: 'Malaise' });
    req.flush({ id: 11 });
  });

  it('Échap ferme le tiroir', () => {
    const { events } = setup();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(events.closed).toBe(1);
  });
});
