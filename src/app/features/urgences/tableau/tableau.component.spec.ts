import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ErBoard, ErRow, duration } from '../data/er.model';
import { TableauComponent } from './tableau.component';

const row = (over: Partial<ErRow> = {}): ErRow => ({
  id: 1, code: 'URG-0211-0001', name: 'KONÉ ADAMA', unknown: false, patient_code: null, sex: 'M', age: '~40 ans', motif: 'Douleur thoracique', arrival_mode: 'Famille', arrived: '09:50', elapsed: 10,
  level: 2, level_label: 'Très urgent', delay: 10, overdue: false, box: 'B', status: 'En soins', staff: 'Dr Traoré', orientation: null, ...over,
});
const BOARD: ErBoard = { now: '10:00', rows: [row(), row({ id: 2, name: 'Inconnue', unknown: true, sex: 'F', level: null, level_label: null, status: 'Attente triage' })], counts: [], untriaged: 1, overdue: 0, total: 2 };

describe('TableauComponent (tableau des urgences)', () => {
  let http: HttpTestingController;
  let page: { wallName: (r: ErRow) => string; summary: (b: ErBoard) => string; style: (l: number | null) => { bg: string }; open: (r: ErRow) => void };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { hasPermission: () => true } }] });
    http = TestBed.inject(HttpTestingController);
    const component = TestBed.createComponent(TableauComponent).componentInstance;
    http.expectOne('/api/er/board').flush(BOARD);
    page = component as unknown as typeof page;
  });

  afterEach(() => http.verify());

  it('l’affichage mural réduit l’identité : nom et initiale, ou « inconnu(e) » avec le sexe', () => {
    expect(page.wallName(row())).toBe('KONÉ A.');
    expect(page.wallName(row({ name: 'Inconnue', unknown: true, sex: 'F' }))).toBe('Inconnue · femme');
    expect(page.wallName(row({ name: 'Inconnu', unknown: true, sex: null }))).toBe('Inconnu');
  });

  it('résume le nombre de patients et de délais dépassés avec les accords', () => {
    expect(page.summary({ ...BOARD, total: 1, overdue: 0 })).toBe('1 patient présent · 0 délai(s) dépassé(s)');
    expect(page.summary({ ...BOARD, total: 7, overdue: 2 })).toBe('7 patients présents · 2 délai(s) dépassé(s)');
  });

  it('un patient non trié a sa propre couleur', () => {
    expect(page.style(null).bg).not.toBe(page.style(1).bg);
  });
});

describe('duration', () => {
  it('formate les minutes puis les heures', () => {
    expect(duration(25)).toBe('25 min');
    expect(duration(60)).toBe('1 h 00');
    expect(duration(102)).toBe('1 h 42');
  });
});
