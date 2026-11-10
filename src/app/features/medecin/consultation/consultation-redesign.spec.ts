import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { Consultation, MedicalFile } from '../data/medical.model';
import { PatientFileStore } from '../data/patient-file.store';
import { DossierDrawerComponent } from './dossier-drawer.component';
import { ConsultationStore } from './consultation.store';
import { ImgTabComponent } from './tabs/img-tab.component';

const FILE = {
  patient: { code: 'MED-003187', nom_complet: 'SANGARÉ Kadiatou', sexe: 'F', age: 34, date_naissance: null, couverture: { type: 'Aucune', organisme: null, part: null } },
  allergies: [{ substance: 'Pénicilline', kind: 'médicament' }],
  antecedents: [{ label: 'Hypertension', neutral: false }], traitements: [{ label: 'Amlodipine 5 mg', neutral: true }],
  vitals: {
    latest: null, series: { tension: [], pouls: [], temperature: [], poids: [] },
    recent: [
      { date: '2026-11-09', recorded_at: '08:20', recorded_by: null, systolic: 18, diastolic: 11, pulse: 96, temperature: 38.7, respiratory_rate: null, spo2: 94, weight_kg: null, flags: { temperature: true } },
      { date: '2026-11-02', recorded_at: '08:22', recorded_by: null, systolic: 12, diastolic: 8, pulse: 80, temperature: 37, respiratory_rate: null, spo2: 98, weight_kg: null, flags: {} },
    ],
  },
  recent_results: [
    { type: 'lab', label: 'NFS · Hémoglobine', value: '7.1', unit: 'g/dL', flag: 'B', date: '2026-11-08' },
    { type: 'imagerie', label: 'Échographie pelvienne', value: 'Examen normal', unit: null, flag: null, date: '2026-11-05' },
  ],
  chronology: [
    { id: 1, kind: 'Consultation', title: 'Paludisme simple', text: null, author: 'Dr Keïta', date: '2026-10-20' },
    { id: 2, kind: 'Résultat', title: 'NFS', text: null, author: null, date: '2026-10-21' },
  ],
  open_consultation_id: 1,
} as unknown as MedicalFile;

const CONSULTATION = {
  id: 1, status: 'en_cours', can_modify: true, patient: { code: 'MED-003187', nom_complet: 'SANGARÉ Kadiatou' }, practitioner: { id: 4, short_name: 'Dr Keïta' },
  imaging: [{ id: 9, code: 'IMG-0001', exam: 'Échographie pelvienne', urgent: false, status: 'Demandé' }],
  counts: { ordo: 0, lab: 0, plan: 0, img: 1 }, lab: { code: null, status: null, urgent: false, selected: [], total: 0 }, plan: { range: 24, base: '', items: [] },
} as unknown as Consultation;

function setup(perms: Permission[]) {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(), PatientFileStore, ConsultationStore,
      { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p) } },
    ],
  });
  const file = TestBed.inject(PatientFileStore);
  file.file.set(FILE);
  return { file, http: TestBed.inject(HttpTestingController), store: TestBed.inject(ConsultationStore) };
}

describe('Tiroir « Dossier » de la consultation', () => {
  it('montre antécédents, traitements, constantes datées, résultats validés et consultations précédentes', () => {
    const { file } = setup([]);
    file.dossierOpen.set(true);
    const f = TestBed.createComponent(DossierDrawerComponent);
    f.detectChanges();
    const text = (f.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Hypertension');
    expect(text).toContain('Amlodipine 5 mg');
    expect(text).toContain('T° 38.7');
    expect(f.nativeElement.querySelector('.dd__flag')).not.toBeNull(); // la valeur hors norme est signalée
    expect(text).toContain('NFS · Hémoglobine');
    expect(text).toContain('Bas');
    expect(text).toContain('Examen normal');
    expect(text).toContain('Paludisme simple');
    expect((f.nativeElement as HTMLElement).querySelectorAll('.dd__prev')).toHaveLength(1); // seul l'événement « Consultation » de la chronologie est listé
    expect((f.nativeElement as HTMLElement).querySelector('a[target="_blank"]')?.getAttribute('href')).toBe('/medecin/patient/MED-003187');
  });

  it('n’a ni voile ni blocage de la page, et Échap le referme', () => {
    const { file } = setup([]);
    file.dossierOpen.set(true);
    const f = TestBed.createComponent(DossierDrawerComponent);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.modal-backdrop, [aria-modal="true"]')).toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    f.detectChanges();
    expect(file.dossierOpen()).toBe(false);
    expect((f.nativeElement as HTMLElement).querySelector('.dd')).toBeNull();
  });
});

describe('Onglet Imagerie de la consultation', () => {
  const options = {
    statuses: [], devices: [
      { code: 'radio', name: 'Radiographie', room: 'S1', equipped: true, sub: '' },
      { code: 'scan', name: 'Scanner', room: null, equipped: false, sub: '' },
    ],
    exams: [{ id: 3, label: 'Radiographie thorax', device: 'radio' }], prescribers: [], report_models: [], preparations: {}, max_images: 12,
  };

  it('exige les renseignements cliniques avant d’envoyer, et lie la demande à la consultation', () => {
    const { http, store } = setup([Permission.ImagerieCreer]);
    store.data.set(CONSULTATION);
    const f = TestBed.createComponent(ImgTabComponent);
    f.detectChanges();
    http.expectOne('/api/imaging/options').flush(options);
    http.expectOne('/api/imaging/patients/MED-003187/results').flush([]);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;

    const send = () => Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Envoyer la demande'))!;
    el.querySelector<HTMLButtonElement>('.img__item')!.click();
    f.detectChanges();
    expect(send().disabled).toBe(true); // examen choisi, mais pas de renseignements cliniques

    const area = el.querySelector<HTMLTextAreaElement>('textarea')!;
    area.value = 'Toux persistante depuis 10 jours';
    area.dispatchEvent(new Event('input'));
    f.detectChanges();
    expect(send().disabled).toBe(false);
    expect(el.textContent).toContain('Allergies : Pénicilline');
    expect(el.textContent).toContain('Non équipé : orientation externe');

    send().click();
    const req = http.expectOne('/api/imaging/requests');
    expect(req.request.body).toMatchObject({ patient: 'MED-003187', tariff_id: 3, practitioner_id: 4, consultation_id: 1, clinical: 'Toux persistante depuis 10 jours' });
    req.flush({ code: 'IMG-0002' });
    http.expectOne('/api/consultations/1?range=24').flush(CONSULTATION);
  });

  it('sans le droit de demander, le catalogue est désactivé et la phrase de droit s’affiche ; refusé (403), le bloc remplace le catalogue', () => {
    const noCreate = setup([]);
    noCreate.store.data.set(CONSULTATION);
    const a = TestBed.createComponent(ImgTabComponent);
    a.detectChanges();
    noCreate.http.expectOne('/api/imaging/options').flush(options);
    noCreate.http.expectOne('/api/imaging/patients/MED-003187/results').flush([]);
    a.detectChanges();
    expect((a.nativeElement as HTMLElement).textContent).toContain('Imagerie · créer');
    expect((a.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.img__item')!.disabled).toBe(true);
    TestBed.resetTestingModule();

    const denied = setup([Permission.ImagerieCreer]);
    denied.store.data.set(CONSULTATION);
    const b = TestBed.createComponent(ImgTabComponent);
    b.detectChanges();
    denied.http.expectOne('/api/imaging/options').flush({ message: 'x' }, { status: 403, statusText: 'Forbidden' });
    denied.http.expectOne('/api/imaging/patients/MED-003187/results').flush([]);
    b.detectChanges();
    expect((b.nativeElement as HTMLElement).textContent).toContain('Imagerie · voir');
    expect((b.nativeElement as HTMLElement).querySelector('.img__item')).toBeNull();
  });
});
