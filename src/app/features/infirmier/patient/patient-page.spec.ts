import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { NursingStore } from '../data/nursing.store';
import { PatientPageComponent } from './patient-page.component';

function setup(perms: Permission[]) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p), user: () => ({ id: 1, name: 'Test' }) } },
    ],
  });
  TestBed.inject(NursingStore).patients.set([{ code: 'MED-000001', nom_complet: 'DIARRA Awa', room: 'Ch 3', allergies: ['Pénicilline'], sexe: 'F', age: 41, motif: 'Paludisme grave', day: 2, doctor: 'Dr Keïta', bed: 'L-12' }]);
  const f = TestBed.createComponent(PatientPageComponent);
  f.componentRef.setInput('code', 'MED-000001');
  return f;
}

describe('Écran « Patient » de l’infirmier', () => {
  it('montre le bandeau (lit, motif, médecin, allergies) et les quatre onglets', () => {
    const f = setup([Permission.PrescriptionsSoinsVoir, Permission.DossierMedicalVoir]);
    f.componentRef.setInput('onglet', 'courbes');
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('L-12');
    expect(text).toContain('DIARRA Awa');
    expect(text).toContain('Paludisme grave');
    expect(text).toContain('Dr Keïta');
    expect(text).toContain('Allergies : Pénicilline');
    const tabs = Array.from((f.nativeElement as HTMLElement).querySelectorAll('[role="tab"]')).map((t) => t.textContent?.trim());
    expect(tabs).toEqual(['Soins', 'Constantes', 'Courbes', 'Transmissions']);
    expect((f.nativeElement as HTMLElement).querySelector('[aria-selected="true"]')?.textContent).toContain('Courbes');
  });

  it('sans le droit du dossier médical, un onglet de dossier affiche le droit manquant au lieu d’une erreur réseau', () => {
    const f = setup([Permission.PrescriptionsSoinsVoir]);
    f.componentRef.setInput('onglet', 'constantes');
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Dossier médical · voir');
    expect((f.nativeElement as HTMLElement).querySelector('app-constantes')).toBeNull();
  });

  it('sans le droit des soins, l’écran s’ouvre sur les constantes', () => {
    const f = setup([Permission.DossierMedicalVoir]);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('[aria-selected="true"]')?.textContent).toContain('Constantes');
  });
});

describe('Écran « Patient » ouvert sans soin touché', () => {
  const both = [Permission.PrescriptionsSoinsVoir, Permission.DossierMedicalVoir];
  const task = (id: number, time: string, status = 'À faire') => ({ id, time, scheduled_at: `2026-11-10 ${time}`, patient: { code: 'MED-000001', nom_complet: 'DIARRA Awa', room: '—', allergies: [] }, acte: 'Paracétamol 1 g', note: null, prescriber: 'Dr Keïta', status, late_minutes: 0, by: null, at: null, reason: null, rescheduled_to: null });

  it('ouvre les constantes par défaut et dit qu’aucun soin n’est prévu', () => {
    const f = setup(both);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-selected="true"]')?.textContent).toContain('Constantes');
    expect(el.textContent).toContain('Aucun soin prévu aujourd’hui');
  });

  it('avec un soin touché (?soin=), ouvre les soins et n’affiche pas la ligne neutre', () => {
    const f = setup(both);
    f.componentRef.setInput('soin', '7');
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[aria-selected="true"]')?.textContent).toContain('Soins');
    expect(el.querySelector('.ip__next')).toBeNull();
  });

  it('annonce le prochain soin et le nombre d’autres soins, avec un compteur sur l’onglet', () => {
    const f = setup(both);
    const store = TestBed.inject(NursingStore);
    (store as unknown as { rawTasks: { set(v: unknown): void } }).rawTasks.set([task(1, '14:00'), task(2, '18:00'), task(3, '20:00')]);
    store.now.set('10:00');
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('.ip__next')?.textContent).toContain('Pas de soin à faire maintenant');
    expect(el.querySelector('.ip__next')?.textContent).toContain('Prochain soin : 14:00 · Paracétamol 1 g · 2 autres aujourd’hui');
    expect(el.querySelector('[role="tab"]')?.textContent).toContain('3');
    expect(el.querySelector('.ip__next button')?.textContent).toContain('Voir le soin');
  });

  it('un patient des urgences porte « Urg. » et un dossier provisoire dit « non renseignées »', () => {
    const f = setup(both);
    TestBed.inject(NursingStore).banners.set({ 'MED-000001': { code: 'MED-000001', nom_complet: 'SANOU Mariam', room: '—', allergies: [], motif: 'Dyspnée', place: { kind: 'urgences', label: 'Urg.', box: 'C', level: 2 }, allergies_known: false } });
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Urg.');
    expect(text).toContain('Dyspnée');
    expect(text).toContain('Allergies : non renseignées');
    expect(text).not.toContain('Aucune allergie connue');
  });

  it('le lien de retour porte le nom de l’écran d’origine', () => {
    const f = setup(both);
    f.componentRef.setInput('from', 'lits');
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.ip__back')?.textContent).toContain('Plan des lits');
  });
});
