import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HandoverCard } from './releve.model';
import { ReleveCardComponent } from './releve-card.component';

const base: HandoverCard = {
  key: 'p1', kind: 'stay', code: 'MED-000001', name: 'DIALLO Bakary', sex: 'M', age: 40, place: { label: '103 A', service: null, room: null }, motif: 'Paludisme grave', doctor: 'Dr Keïta', day: 2,
  stay_code: null, flags: [{ key: 'care_overdue', label: '1 soin en retard', tone: 'amber' }], attention: 'amber', changed_at: null, reviewed: false, reviewed_at: null,
};

function render(card: HandoverCard, open: boolean) {
  TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(ReleveCardComponent);
  fixture.componentRef.setInput('card', card);
  fixture.componentRef.setInput('open', open);
  fixture.componentRef.setInput('today', '2026-11-02');
  fixture.detectChanges();
  return fixture;
}

describe('ReleveCardComponent', () => {
  it('replié : nom, lit, drapeaux, aucun détail', () => {
    const el: HTMLElement = render(base, false).nativeElement;
    expect(el.textContent).toContain('DIALLO Bakary');
    expect(el.textContent).toContain('103 A');
    expect(el.textContent).toContain('1 soin en retard');
    expect(el.querySelector('.rc__body')).toBeNull();
  });

  it('déplié : seules les familles présentes dans la carte s’écrivent (pas de droit = pas de section)', () => {
    const soins = { done: 0, missed: { total: 0, items: [] }, postponed: { total: 0, items: [] }, next: { total: 0, items: [] }, orders: { total: 0, items: [] },
      overdue: { total: 1, items: [{ time: '08:00', day: '2026-11-02', acte: 'Ceftriaxone 1 g', late_minutes: 130 }] } };
    const el: HTMLElement = render({ ...base, soins }, true).nativeElement;
    expect(el.textContent).toContain('Soins');
    expect(el.textContent).toContain('Ceftriaxone 1 g');
    expect(el.textContent).toContain('2 h 10');
    for (const absent of ['Constantes', 'Transmissions', 'Résultats', 'Traitement']) expect(el.textContent).not.toContain(absent);
  });

  it('un bouton « Relever » demande le changement d’état', () => {
    const fixture = render(base, false);
    const seen: boolean[] = [];
    fixture.componentInstance.reviewed.subscribe((v) => seen.push(v));
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn')!.click();
    expect(seen).toEqual([true]);
  });
});
