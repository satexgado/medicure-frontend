import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { LabDetail } from '../data/lab.model';
import { DemandeDrawerComponent, currentStep } from './demande-drawer.component';

const detail = (stage: number): LabDetail => ({
  code: 'DEM-0411-0005', patient: { code: 'MED-000001', nom_complet: 'TRAORÉ Hawa' }, tests: ['Glycémie'], presc: 'Dr Traoré', service: 'Hospitalisation', urgent: false, status: 'Échantillon reçu', stage,
  critical: false, created: '07:00', collected_at: null, received_at: null, tubes: [], age_sexe: '61 ans · Femme', prescriber: { name: 'Dr Issa Traoré', phone: '70 00 00 00' }, editable: true,
  clinical_info: 'Fièvre depuis 3 jours', results: [],
});

function setup(perms: Permission[], stage: number, etape: string | null = null) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
      { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p) } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const f = TestBed.createComponent(DemandeDrawerComponent);
  f.componentRef.setInput('code', 'DEM-0411-0005');
  f.componentRef.setInput('etape', etape);
  f.detectChanges();
  http.expectOne('/api/lab/requests/DEM-0411-0005').flush(detail(stage));
  f.detectChanges();
  const el = f.nativeElement as HTMLElement;
  const steps = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.ld__step'));
  return { f, el, http, steps };
}

describe('Tiroir de demande du laboratoire (étapes)', () => {
  it('l’étape en cours se déduit du rang de la demande', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(currentStep)).toEqual([0, 0, 1, 1, 2, 3, 3]);
  });

  it('montre le patient, le prescripteur avec son téléphone et les renseignements cliniques ; les étapes futures sont désactivées', () => {
    const { el, steps } = setup([Permission.LaboratoireVoir, Permission.LaboratoireModifier], 2);
    expect(el.textContent).toContain('TRAORÉ Hawa');
    expect(el.textContent).toContain('70 00 00 00');
    expect(el.textContent).toContain('Fièvre depuis 3 jours');
    expect(steps().map((s) => s.disabled)).toEqual([false, false, true, true, true]);
    expect(steps()[1].getAttribute('aria-selected')).toBe('true'); // saisie : l'étape en cours
  });

  it('en lecture seule, la saisie n’affiche aucune valeur : une phrase de droit remplace l’étape', () => {
    const { el } = setup([Permission.LaboratoireVoir], 2);
    expect(el.querySelector('app-lab-saisie')).toBeNull();
    expect(el.textContent).toContain('Les valeurs ne s’affichent qu’après validation');
  });

  it('sans le droit de valider, la validation dit que la demande reste « À valider »', () => {
    const { el } = setup([Permission.LaboratoireVoir, Permission.LaboratoireModifier], 4);
    expect(el.querySelector('app-lab-validation')).toBeNull();
    expect(el.textContent).toContain('La demande reste « À valider »');
  });

  it('une étape passée se relit d’un clic, sans que l’adresse l’ait demandée', () => {
    const { f, el, steps } = setup([Permission.LaboratoireVoir, Permission.LaboratoireModifier, Permission.LaboratoireValider], 4);
    expect(steps()[2].getAttribute('aria-selected')).toBe('true');
    steps()[0].click();
    f.detectChanges();
    expect(steps()[0].getAttribute('aria-selected')).toBe('true');
    expect(el.querySelector('app-lab-prelevements')).not.toBeNull();
  });
});
