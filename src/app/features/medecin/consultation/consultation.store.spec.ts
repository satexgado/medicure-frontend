import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Consultation } from '../data/medical.model';
import { fcfa } from './tabs/lab-tab.component';
import { nextOccurrence } from './tabs/plan-tab.component';
import { ConsultationStore } from './consultation.store';

const consultation = (over: Partial<Consultation>): Consultation => ({
  id: 7, status: 'en_cours', can_modify: true, patient: { code: 'MED-003187', nom_complet: 'SANGARÉ Kadiatou' },
  practitioner: { id: 1, short_name: 'Dr Keïta' }, started_at: '09:00', closed_at: null, model: 'Généraliste', models: ['Généraliste'],
  model_fields_spec: {}, motif: null, histoire: null, examen: null, model_fields: {}, hypotheses: null, diagnosis: null, conclusion: null,
  today_vitals: null, prescription: { validated_at: null, lines: [] }, lab: { code: null, status: null, urgent: false, selected: [], total: 0 },
  plan: { range: 24, base: '2026-10-29T09:00:00+00:00', items: [] }, documents: {},
  recap: { diagnosis: null, prescription_count: 0, prescription_validated: false, pending_allergy_alerts: 0, lab_count: 0, lab_urgent: false, care_items: 0, img_count: 0 },
  acts: [], acts_total: 0, counts: { ordo: 0, lab: 0, plan: 0, img: 0 }, imaging: [], ...over,
});

describe('ConsultationStore', () => {
  let store: ConsultationStore;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [ConsultationStore, provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(ConsultationStore);
  });

  it('double la fréquence en restant sur une valeur autorisée (2, 4, 6, 8 ou 12 h)', () => {
    expect(store.halved(12)).toBe(6);
    expect(store.halved(8)).toBe(4);
    expect(store.halved(6)).toBe(2); // 3 h n'existe pas : on prend la fréquence autorisée la plus proche
    expect(store.halved(4)).toBe(2);
    expect(store.halved(2)).toBe(2);
  });

  it('est en lecture seule quand la consultation est clôturée ou appartient à un autre médecin', () => {
    expect(store.readOnly()).toBe(true); // rien de chargé
    store.data.set(consultation({}));
    expect(store.readOnly()).toBe(false);
    store.data.set(consultation({ status: 'cloturee' }));
    expect(store.readOnly()).toBe(true);
    store.data.set(consultation({ can_modify: false }));
    expect(store.readOnly()).toBe(true);
  });
});

describe('nextOccurrence', () => {
  const at = (h: number, m: number) => new Date(2026, 9, 29, h, m); // 29/10/2026

  it("garde aujourd'hui une heure encore à venir", () => {
    expect(nextOccurrence('10:00', at(9, 20))).toBe('2026-10-29 10:00');
    expect(nextOccurrence('09:20', at(9, 20))).toBe('2026-10-29 09:20');
  });

  it('passe à demain une heure déjà écoulée, y compris en fin de mois', () => {
    expect(nextOccurrence('08:00', at(9, 20))).toBe('2026-10-30 08:00');
    expect(nextOccurrence('08:00', new Date(2026, 9, 31, 9, 20))).toBe('2026-11-01 08:00');
  });
});

describe('fcfa', () => {
  it('formate les montants avec séparateur de milliers', () => {
    expect(fcfa(1500)).toBe('1 500 FCFA');
    expect(fcfa(23500)).toBe('23 500 FCFA');
    expect(fcfa(500)).toBe('500 FCFA');
  });
});
