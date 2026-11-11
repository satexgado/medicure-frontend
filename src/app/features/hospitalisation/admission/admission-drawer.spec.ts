import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Admissible, PlanBed } from '../data/hospital.model';
import { AdmissionDrawerComponent } from './admission-drawer.component';

const bed = (id: number, code: string, room: string): PlanBed => ({ id, code, service: 'Médecine', room, status: 'libre', block_reason: null, stay: null, reserved: null });
const BEDS = [bed(7, 'B-07', 'Chambre 6'), bed(8, 'B-08', 'Chambre 8'), bed(13, 'B-13', 'Chambre 12')];
const PATIENT: Admissible = { code: 'MED-003982', name: 'KONÉ Adama', age: 41, sex: 'M' };

function setup(inputs: Record<string, unknown>) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const http = TestBed.inject(HttpTestingController);
  const f = TestBed.createComponent(AdmissionDrawerComponent);
  f.componentRef.setInput('initialBed', BEDS[1]);
  f.componentRef.setInput('candidates', BEDS);
  f.componentRef.setInput('doctors', [{ id: 1, name: 'Dr Sissoko' }, { id: 2, name: 'Dr Maïga' }]);
  f.componentRef.setInput('expectedDays', [3, 5, 7, 10]);
  for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const button = (label: string) => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes(label))!;
  return { f, el, http, button };
}

describe('Tiroir d’admission (plan des lits et visite d’urgences)', () => {
  it('grisé tant qu’il manque le patient ou le motif, avec une phrase qui dit quoi', () => {
    const { el, button } = setup({});
    expect(button('Admettre en B-08').disabled).toBe(true);
    expect(el.textContent).toContain('Il manque : le patient, le motif.');
  });

  it('depuis une visite : bandeau d’origine, patient verrouillé, allergies connues, motif et médecin repris', () => {
    const { el, button, http } = setup({ initialPatient: PATIENT, locked: true, origin: 'visite URG-1111-0007', initialMotif: 'Paludisme grave', initialDoctorId: 2, knownAllergies: ['Pénicilline'] });
    expect(el.textContent).toContain('Depuis les urgences');
    expect(el.textContent).toContain('visite URG-1111-0007');
    expect(el.textContent).toContain('verrouillé par la visite');
    expect(el.textContent).not.toContain('Changer');
    expect(el.textContent).toContain('Allergies : Pénicilline');
    expect(el.textContent).toContain('Prêt à admettre. Le lit passe en « occupé ».');
    expect(button('Dr Maïga').classList).toContain('chip--on');
    http.verify();
  });

  it('le lit se change sans fermer et l’admission part avec le lit choisi', () => {
    const { f, button, http } = setup({ initialPatient: PATIENT, locked: true, initialMotif: 'Paludisme grave', knownAllergies: [] });
    const admitted: unknown[] = [];
    f.componentInstance.admitted.subscribe((p) => admitted.push(p));
    button('B-13').click();
    f.detectChanges();
    button('5 jours').click();
    f.detectChanges();
    button('Admettre en B-13').click();
    const req = http.expectOne('/api/hospital/admissions');
    expect(req.request.body).toMatchObject({ bed_id: 13, patient: 'MED-003982', motif: 'Paludisme grave', practitioner_id: 1, expected_days: 5 });
    req.flush({ stay: { id: 1 }, plan: { beds: [] } });
    expect(admitted).toEqual([{ plan: { beds: [] }, stayId: 1 }]);
    expect(admitted).toHaveLength(1);
  });

  it('Échap ferme le tiroir', () => {
    const { f } = setup({});
    let closed = 0;
    f.componentInstance.closed.subscribe(() => closed++);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(closed).toBe(1);
  });
});
