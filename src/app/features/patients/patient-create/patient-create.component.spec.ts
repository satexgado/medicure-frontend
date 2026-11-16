import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Patient } from '../data/patient.model';
import { PatientCreateComponent } from './patient-create.component';

const PATIENT: Patient = {
  code: 'MED-008402', nom: 'ESSAI', prenoms: 'Revue', nom_complet: 'ESSAI Revue', sexe: 'F', date_naissance: null, age: 40, age_estime: true,
  telephone: '70 00 00 99', quartier: 'Kati', repere: null, urgence_nom: null, urgence_tel: null,
  couverture: { type: 'Mutuelle', organisme: 'INPS', numero_adherent: 'A-12', part: 80, valide_jusqu_au: null },
  derniere_visite: null, compte_portail: false, identite_verifiee: true, inscrit_via: 'guichet', created_at: null, redirected_from: null,
};

type Page = { form: { patchValue: (v: Record<string, unknown>) => void; getRawValue: () => Record<string, unknown> }; canSave: () => boolean; saveHint: () => string; setSexe: (s: 'F' | 'M') => void; save: () => void };

describe('Dossier patient : création et correction', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<PatientCreateComponent>;
  let page: Page;

  function open(code?: string): void {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PatientCreateComponent);
    if (code) fixture.componentRef.setInput('code', code);
    fixture.detectChanges();
    page = fixture.componentInstance as unknown as Page;
    http.match((r) => r.url.includes('next-code') || r.url.includes('prochain')).forEach((r) => r.flush({ code: 'MED-009999' }));
  }

  afterEach(() => http.match(() => true));

  it('création : aucun sexe n’est pré-sélectionné, et le dossier ne s’enregistre pas tant qu’il n’est pas choisi', () => {
    open();
    expect(page.form.getRawValue()['sexe']).toBeNull();
    page.form.patchValue({ nom: 'KONÉ', prenoms: 'Awa', age: '30', tel: '70 11 22 33' });
    expect(page.canSave()).toBe(false);
    expect(page.saveHint()).toContain('sexe');
    expect((fixture.nativeElement as HTMLElement).querySelector('[aria-labelledby="l-sexe"] .chip--on')).toBeNull();

    page.setSexe('M');
    expect(page.canSave()).toBe(true);
  });

  it('correction : la fiche est chargée dans le formulaire, sans alerte de doublon, et s’enregistre par une mise à jour', async () => {
    open('MED-008402');
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/patients/MED-008402')).flush(PATIENT);
    fixture.detectChanges();

    const v = page.form.getRawValue();
    expect([v['nom'], v['sexe'], v['age'], v['dob'], v['cover'], v['org']]).toEqual(['ESSAI', 'F', '40', '', 'Mutuelle', 'INPS']);
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Corriger');

    await new Promise((r) => setTimeout(r, 400)); // au-delà du délai de la recherche de doublons
    expect(http.match((r) => r.url.includes('duplicates') || r.url.includes('doublons'))).toHaveLength(0);

    page.setSexe('M');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    page.save();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/patients/MED-008402'));
    expect([put.request.body.sexe, put.request.body.age_estime, put.request.body.organisme]).toEqual(['M', 40, 'INPS']);
    put.flush({ ...PATIENT, sexe: 'M' });
    expect(navigate).toHaveBeenCalledWith(['/patients', 'MED-008402']);
  });

  it('correction : tant que la fiche n’est pas chargée, rien ne s’enregistre', () => {
    open('MED-008402');
    page.form.patchValue({ nom: 'X', prenoms: 'Y', age: '3', tel: '70 00 00 00', sexe: 'F' });
    expect(page.canSave()).toBe(false);
  });
});
