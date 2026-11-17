import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { HistoryItem, HistoryPage } from '../../../shared/patient-views/patient-history.model';
import { PatientSummary } from '../../../shared/patient-drawer/patient-summary.model';
import { PatientHistoriqueComponent } from './patient-historique.component';

const CODE = 'MED-003187';
const today = new Date();
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const summary = (over: Partial<PatientSummary> = {}): PatientSummary => ({
  identite: { code: CODE, nom_complet: 'SANGARÉ Kadiatou', sexe: 'F', age: 34, identite_verifiee: true, redirected_from: null }, ...over,
});

const item = (over: Partial<HistoryItem>): HistoryItem => ({
  key: 'facture-1', family: 'facture', day: iso(today), time: '10:30', at: today.toISOString(), title: 'Facture FAC-1', subtitle: 'Consultation',
  status: 'Reste dû 4 000 FCFA', tone: 'warn', ref: 'FAC-1', ...over,
});

const page = (items: HistoryItem[], over: Partial<HistoryPage> = {}): HistoryPage => ({
  items, next: null, families: [{ key: 'rdv', label: 'Rendez-vous' }, { key: 'facture', label: 'Factures' }], ...over,
});

function setup(perms: Permission[]) {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p) } }],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(PatientHistoriqueComponent);
  fixture.componentRef.setInput('code', CODE);
  fixture.detectChanges();
  const el = () => fixture.nativeElement as HTMLElement;
  /** Répond à la fiche rapide (bandeau) puis à la première page du fil. */
  const load = (s: PatientSummary, p: HistoryPage) => {
    http.expectOne(`/api/patients/${CODE}/summary`).flush(s);
    fixture.detectChanges();
    http.expectOne((r) => r.url === `/api/patients/${CODE}/history`).flush(p);
    fixture.detectChanges();
  };
  return { http, fixture, el, load };
}

describe('PatientHistoriqueComponent', () => {
  it('affiche le fil groupé par journée, chaque ligne avec son statut et un lien vers le module quand le droit existe', () => {
    const { http, el, load } = setup([Permission.CaisseVoir, Permission.AgendaVoir]);
    load(summary(), page([
      item({}),
      item({ key: 'rdv-9', family: 'rdv', title: 'Rendez-vous · Dr Keïta', status: 'Terminé', tone: 'ok', ref: null, day: iso(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)), time: '09:00' }),
    ]));

    expect(el().querySelector('h1')?.textContent).toContain('SANGARÉ Kadiatou');
    expect(Array.from(el().querySelectorAll('.hj__dayhead')).map((h) => h.textContent?.trim())).toEqual(['Aujourd’hui', 'Hier']);
    const rows = el().querySelectorAll('.hj__row');
    expect(rows[0].tagName).toBe('A'); // facture : la caisse se lit
    expect(rows[0].getAttribute('href')).toContain('/caisse/jour');
    expect(rows[0].textContent).toContain('Reste dû 4 000 FCFA');
    expect(rows[1].tagName).toBe('DIV'); // rendez-vous : résumé seul
    http.verify();
  });

  it('une famille sans droit de lecture de l’écran reste un résumé (pas de lien mort)', () => {
    const { el, load } = setup([Permission.AgendaVoir]);
    load(summary(), page([item({})], { families: [{ key: 'facture', label: 'Factures' }] }));
    expect(el().querySelector('a.hj__row')).toBeNull();
    expect(el().querySelector('.hj__row')).not.toBeNull();
  });

  it('le filtre par famille relit le fil côté serveur ; « Tout » remet tout', () => {
    const { http, fixture, el, load } = setup([Permission.CaisseVoir, Permission.AgendaVoir]);
    load(summary(), page([item({})]));

    const chips = Array.from(el().querySelectorAll<HTMLButtonElement>('.hj__filters .chip'));
    expect(chips.map((c) => c.textContent?.trim())).toEqual(['Tout', 'Rendez-vous', 'Factures']);
    chips[1].click();
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === `/api/patients/${CODE}/history` && r.params.get('family') === 'rdv');
    req.flush(page([], { families: page([]).families }));
    fixture.detectChanges();
    expect(el().textContent).toContain('Aucun élément de ce type');
    expect(el().querySelector('.chip--on')?.textContent).toContain('Rendez-vous');
  });

  it('un profil dont aucun module n’a d’historique le dit et renvoie aux autres vues', () => {
    const { el, load } = setup([Permission.DossierAdminVoir]);
    load(summary({ administratif: { telephone: null, quartier: null, compte_portail: false, urgence_nom: null, urgence_tel: null, couverture: { type: 'Aucune', organisme: null, part: null, valide_jusqu_au: null, valide: false }, derniere_visite: null } }), page([], { families: [] }));
    expect(el().textContent).toContain('Aucun historique à afficher pour votre profil');
    expect(el().querySelector('mc-patient-views')).not.toBeNull();
  });

  it('le bandeau montre les allergies et l’étape du parcours quand le serveur les envoie', () => {
    const { el, load } = setup([Permission.DossierMedicalVoir, Permission.CaisseVoir]);
    load(summary({
      clinique: { allergies: [{ substance: 'Pénicilline', kind: 'médicament' }], antecedents: [], traitements: [], constantes: null },
      parcours: [{ key: 'attente', label: 'Attente médecin', state: 'active', since: '09:42' }],
    }), page([item({})]));
    expect(el().querySelector('.hj__allergy')?.textContent).toContain('Pénicilline');
    expect(el().textContent).toContain('Attente médecin · 09:42');
  });

  it('un dossier introuvable ou refusé le dit clairement', () => {
    const a = setup([Permission.CaisseVoir]);
    a.http.expectOne(`/api/patients/${CODE}/summary`).flush({ message: 'x' }, { status: 404, statusText: 'nf' });
    a.fixture.detectChanges();
    expect(a.el().textContent).toContain('Dossier introuvable');
    TestBed.resetTestingModule();
    const b = setup([Permission.CaisseVoir]);
    b.http.expectOne(`/api/patients/${CODE}/summary`).flush({ message: 'x' }, { status: 403, statusText: 'no' });
    b.fixture.detectChanges();
    expect(b.el().textContent).toContain('Accès refusé');
  });

  it('une lecture de page suivante transmet le curseur et ajoute les lignes à la suite', () => {
    const { http, fixture, el, load } = setup([Permission.CaisseVoir]);
    load(summary(), page([item({ key: 'facture-2', title: 'Facture FAC-2' })], { next: '1731800000_facture-2' }));
    expect(el().querySelector('.hj__end')).toBeNull();
    // Le défilement déclenche `more()` : en test on l'appelle comme le ferait l'observateur.
    (fixture.componentInstance as unknown as { more(): void }).more();
    const req = http.expectOne((r) => r.url === `/api/patients/${CODE}/history` && r.params.get('before') === '1731800000_facture-2');
    req.flush(page([item({ key: 'facture-1', title: 'Facture FAC-1' })]));
    fixture.detectChanges();
    expect(el().querySelectorAll('.hj__row').length).toBe(2);
    expect(el().querySelector('.hj__end')?.textContent).toContain('Début de l’historique');
  });
});
