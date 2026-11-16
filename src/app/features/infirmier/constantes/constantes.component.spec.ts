import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { NursingStore } from '../data/nursing.store';
import { ConstantesComponent } from './constantes.component';

/**
 * Un patient arrivé pour une consultation n'a pas de soin prévu : il n'est donc pas dans la liste « patients ayant un soin aujourd'hui ».
 * Ses constantes doivent quand même pouvoir s'enregistrer (c'est l'étape « Accueil · constantes » du parcours).
 */
describe('Constantes d’un patient hors de la liste des soins du jour', () => {
  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: AuthService, useValue: { hasPermission: (p: Permission) => p === Permission.DossierMedicalModifier || p === Permission.DossierMedicalVoir, user: () => ({ id: 1, name: 'Test' }) } },
      ],
    });
    const store = TestBed.inject(NursingStore);
    store.patients.set([]);
    const f = TestBed.createComponent(ConstantesComponent);
    f.componentRef.setInput('patient', 'MED-004120');
    f.componentRef.setInput('embedded', true);
    f.detectChanges();
    return { f, store, http: TestBed.inject(HttpTestingController), el: f.nativeElement as HTMLElement };
  }
  const saveButton = (el: HTMLElement) => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Enregistrer'))!;
  const key = (el: HTMLElement, k: string) => Array.from(el.querySelectorAll<HTMLButtonElement>('.inf-vitals button, aside button')).find((b) => b.textContent?.trim() === k && !b.classList.contains('inf-choice'));

  it('le bouton « Enregistrer » s’active dès qu’une valeur est saisie, et l’envoi part pour ce patient', async () => {
    const { f, el, http } = setup();
    expect(saveButton(el).disabled).toBe(true); // rien de saisi

    (f.componentInstance as unknown as { press: (k: string) => void }).press('1');
    (f.componentInstance as unknown as { press: (k: string) => void }).press('2');
    f.detectChanges();
    expect(saveButton(el).disabled).toBe(false);

    saveButton(el).click();
    await Promise.resolve();
    const req = http.match((r) => r.method === 'POST' && r.url.endsWith('/patients/MED-004120/vitals'));
    expect(req).toHaveLength(1);
    expect(req[0].request.body.systolic).toBe(12);
    expect(key(el, '1')).toBeDefined();
  });

  it('le nom du libellé vient du bandeau ou de l’historique, à défaut du code du dossier', () => {
    const { store } = setup();
    expect(store.patientName('MED-004120')).toBe('MED-004120');
    store.banners.set({ 'MED-004120': { code: 'MED-004120', nom_complet: 'COULIBALY Moussa' } as never });
    expect(store.patientName('MED-004120')).toBe('COULIBALY Moussa');
  });
});
