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
