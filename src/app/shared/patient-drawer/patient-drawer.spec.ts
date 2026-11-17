import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Permission } from '../../core/models/auth/permission.enum';
import { AuthService } from '../../core/services/auth.service';
import { BookingPanelService } from '../../features/secretariat/data/booking-panel.service';
import { PatientDrawerComponent } from './patient-drawer.component';
import { PatientDrawerService } from './patient-drawer.service';
import { PatientLinkDirective } from './patient-link.directive';
import { PatientSummary } from './patient-summary.model';
import { PatientSummaryService, SUMMARY_CACHE_MS } from './patient-summary.service';

const CODE = 'MED-003187';

const summary = (over: Partial<PatientSummary> = {}): PatientSummary => ({
  identite: { code: CODE, nom_complet: 'SANGARÉ Kadiatou', sexe: 'F', age: 34, identite_verifiee: true, redirected_from: null },
  ...over,
});
const admin = {
  telephone: '70 12 34 56', quartier: 'Kati Coco', compte_portail: true, urgence_nom: null, urgence_tel: null,
  couverture: { type: 'Mutuelle', organisme: 'Sonavie', part: 70, valide_jusqu_au: '2027-01-31', valide: true }, derniere_visite: null,
};
const clinical = {
  allergies: [{ substance: 'Pénicilline', kind: 'médicament' }], antecedents: [{ label: 'Hypertension', neutral: false }],
  traitements: [{ label: 'Amlodipine 5 mg', neutral: true }],
  constantes: { recorded_at: '09:10', date: '2026-11-09', systolic: 18, diastolic: 11, pulse: 88, temperature: null, respiratory_rate: null, spo2: null, weight_kg: null, flags: { blood_pressure: true } },
};

function setup(perms: Permission[]) {
  const navigate = vi.fn().mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(), provideHttpClientTesting(),
      { provide: AuthService, useValue: { hasPermission: (p: Permission) => perms.includes(p) } },
      { provide: Router, useValue: { navigate } },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(PatientDrawerComponent);
  const drawer = TestBed.inject(PatientDrawerService);
  const el = () => fixture.nativeElement as HTMLElement;
  const open = (data: PatientSummary | { status: number }) => {
    drawer.open(CODE, 'SANGARÉ Kadiatou');
    fixture.detectChanges();
    const req = http.expectOne(`/api/patients/${CODE}/summary`);
    if ('identite' in data) req.flush(data);
    else req.flush({ message: 'x' }, { status: data.status, statusText: 'err' });
    fixture.detectChanges();
  };
  return { http, fixture, drawer, el, open, navigate };
}

describe('PatientSummaryService', () => {
  it('réutilise une fiche lue il y a moins de 60 s, puis la relit', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(PatientSummaryService);
    let now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    service.get(CODE).subscribe();
    http.expectOne(`/api/patients/${CODE}/summary`).flush(summary());

    now += SUMMARY_CACHE_MS - 1;
    let cached: PatientSummary | null = null;
    service.get(CODE).subscribe((s) => (cached = s));
    http.expectNone(`/api/patients/${CODE}/summary`);
    expect(cached).not.toBeNull();

    now += 2; // 60 s écoulées
    service.get(CODE).subscribe();
    http.expectOne(`/api/patients/${CODE}/summary`).flush(summary());

    service.get(CODE, true).subscribe(); // « Réessayer » ignore la mémoire
    http.expectOne(`/api/patients/${CODE}/summary`).flush(summary());

    service.clear();
    service.get(CODE).subscribe();
    http.expectOne(`/api/patients/${CODE}/summary`).flush(summary());
    http.verify();
    vi.restoreAllMocks();
  });
});

@Component({
  imports: [PatientLinkDirective],
  template: `
    <div class="card" (click)="cardClicks = cardClicks + 1">
      <strong id="named" [mcPatient]="code" mcPatientName="SANGARÉ Kadiatou">SANGARÉ Kadiatou</strong>
    </div>
  `,
})
class HostComponent {
  code: string | null = CODE;
  cardClicks = 0;
}

describe('PatientLinkDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let drawer: PatientDrawerService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(HostComponent);
    drawer = TestBed.inject(PatientDrawerService);
    fixture.detectChanges();
  });

  const q = (s: string) => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(s)!;

  it('un clic sur le nom ouvre la fiche rapide sans déclencher la carte qui le contient', () => {
    expect(q('#named').getAttribute('role')).toBe('button');
    expect(q('#named').tabIndex).toBe(0);
    q('#named').click();
    expect(drawer.target()).toEqual({ code: CODE, name: 'SANGARÉ Kadiatou' });
    expect(fixture.componentInstance.cardClicks).toBe(0);
  });

  it('Entrée ouvre aussi la fiche (clavier)', () => {
    q('#named').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(drawer.target()?.code).toBe(CODE);
  });

  it('sans code (patient inconnu), le nom reste un simple texte et ne déclenche rien', () => {
    fixture.componentInstance.code = null;
    fixture.changeDetectorRef.markForCheck();
    fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.code = null;
    fixture.detectChanges();
    const named = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('#named')!;
    expect(named.getAttribute('role')).toBeNull();
    expect(named.getAttribute('tabindex')).toBeNull();
    named.click();
    expect(drawer.target()).toBeNull();
    expect(fixture.componentInstance.cardClicks).toBe(1); // la carte garde son clic
  });
});

describe('PatientDrawerComponent', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Libellés des boutons du pied du tiroir. */
  const footer = (root: HTMLElement) => Array.from(root.querySelectorAll('.pd__foot button')).map((b) => b.textContent?.trim() ?? '');

  it("n'affiche que les sections envoyées : un profil administratif ne voit ni solde ni résumé médical", () => {
    const { http, el, open } = setup([Permission.DossierAdminVoir, Permission.AgendaVoir]);
    open(summary({ administratif: admin, prochain_rdv: { date: '2026-11-12', time: '09:00', practitioner: 'Dr Keïta', motif: 'Contrôle', status: 'Prévu' } }));

    const text = el().textContent ?? '';
    expect(text).toContain('SANGARÉ Kadiatou');
    expect(text).toContain('70 12 34 56');
    expect(text).toContain('Sonavie');
    expect(text).toContain('Dr Keïta');
    expect(text).not.toContain('Résumé médical');
    expect(text).not.toContain('Solde');
    // Les vues du patient portent partout le même nom : « Historique » toujours, « Administratif » pour la fiche, pas de « Médical » sans droit.
    expect(footer(el())).toEqual(['Historique', 'Administratif']);
    http.verify();
  });

  it('le ruban « Parcours aujourd’hui » ne s’affiche que si le serveur l’envoie, avec l’étape en cours annoncée', () => {
    const { el, open } = setup([Permission.CaisseVoir]);
    open(summary({ parcours: [{ key: 'attente', label: 'Attente médecin', state: 'done', since: '09:20' }, { key: 'caisse', label: 'Caisse', state: 'active', since: '09:50' }] }));
    const text = el().textContent ?? '';
    expect(text).toContain('Parcours aujourd’hui');
    expect(Array.from(el().querySelectorAll('.pd__journey li')).map((l) => l.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['Attente médecin09:20 (fait)', 'Caisse09:50 (en cours)']);
    expect(el().querySelector('.pd__step--active')?.getAttribute('aria-current')).toBe('step');
  });

  it('un profil qui n’a que l’identité lit pourquoi la fiche est vide ; le lien vers le Parcours n’apparaît que s’il peut le lire', () => {
    const none = setup([Permission.BlocVoir]);
    none.open(summary({}));
    expect(none.el().textContent).toContain('ne voit que l’identité de ce patient');
    expect(none.el().querySelector('.pd__link')).toBeNull();
    TestBed.resetTestingModule();
    const withFlow = setup([Permission.CaisseVoir]);
    withFlow.open(summary({}));
    expect(withFlow.el().querySelector('.pd__link')?.textContent).toContain('parcours des patients');
  });

  it('sans la section « parcours » du serveur, aucun ruban', () => {
    const { el, open } = setup([Permission.CaisseVoir]);
    open(summary({}));
    expect(el().textContent).not.toContain('Parcours aujourd’hui');
  });

  it('un profil clinique voit la bande d’allergies, les antécédents et les constantes hors norme signalées', () => {
    const { el, open } = setup([Permission.DossierMedicalVoir]);
    open(summary({ clinique: clinical }));

    const text = el().textContent ?? '';
    expect(text).toContain('Allergies');
    expect(text).toContain('Pénicilline');
    expect(text).toContain('Hypertension');
    expect(text).toContain('Amlodipine 5 mg');
    expect(text).toContain('18/11');
    expect(text).toContain('hors norme');
    expect(el().querySelector('.pd__vital--flag')).not.toBeNull();
    expect(footer(el())).toEqual(expect.arrayContaining(['Historique', 'Médical']));
    expect(footer(el())).not.toContain('Administratif');
  });

  it('« Historique » ouvre le fil du patient (même adresse pour tous les profils) et referme le tiroir', () => {
    const { el, open, navigate, drawer } = setup([Permission.CaisseVoir]);
    open(summary({}));
    Array.from(el().querySelectorAll<HTMLButtonElement>('.pd__foot button')).find((b) => b.textContent?.includes('Historique'))!.click();
    expect(navigate).toHaveBeenCalledWith(['/patients', CODE, 'historique'], { queryParams: undefined });
    expect(drawer.target()).toBeNull();
  });

  it('la caisse voit le solde et ouvre la facture dans « À encaisser »', () => {
    const { el, open, navigate, drawer } = setup([Permission.CaisseVoir]);
    open(summary({ solde: { due: 6500, count: 2, invoices: [{ code: 'FAC-9100-0001', date: '2026-11-02', due: 4000 }, { code: 'FAC-9100-0002', date: '2026-11-03', due: 2500 }] } }));

    expect(el().textContent).toContain('6 500 FCFA');
    el().querySelector<HTMLButtonElement>('.pd__invoice')!.click();
    expect(navigate).toHaveBeenCalledWith(['/caisse/jour'], { queryParams: { facture: 'FAC-9100-0001' } });
    expect(drawer.target()).toBeNull(); // le tiroir se referme en changeant d’écran
  });

  it('« Prendre un rendez-vous » demande le droit de réserver et ouvre le panneau pré-rempli', () => {
    const noRight = setup([Permission.DossierAdminVoir]);
    noRight.open(summary({ administratif: admin }));
    expect(noRight.el().textContent).not.toContain('Prendre un rendez-vous');
    TestBed.resetTestingModule();

    const { el, open, drawer } = setup([Permission.DossierAdminVoir, Permission.AgendaCreer]);
    const booking = TestBed.inject(BookingPanelService);
    const spy = vi.spyOn(booking, 'openNew');
    open(summary({ administratif: admin }));
    const button = Array.from(el().querySelectorAll<HTMLButtonElement>('.pd__foot button')).find((b) => b.textContent?.includes('Prendre un rendez-vous'))!;
    button.click();

    expect(spy).toHaveBeenCalledWith({ patient: { code: CODE, nom_complet: 'SANGARÉ Kadiatou', age: 34, telephone: '70 12 34 56', compte_portail: true } });
    expect(drawer.target()).toBeNull();
  });

  it('Échap referme le tiroir et rend le focus à l’élément qui l’avait ouvert', () => {
    const { drawer, fixture, el } = setup([Permission.DossierAdminVoir]);
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    drawer.open(CODE, undefined, opener);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne(`/api/patients/${CODE}/summary`).flush(summary({ administratif: admin }));
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(drawer.target()).toBeNull();
    expect(el().querySelector('.pd')).toBeNull();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('dit honnêtement pourquoi la fiche est vide : droit manquant, dossier introuvable, hors ligne', () => {
    const denied = setup([Permission.AgendaVoir]);
    denied.open({ status: 403 });
    expect(denied.el().textContent).toContain('n’a pas accès');
    TestBed.resetTestingModule();

    const missing = setup([Permission.AgendaVoir]);
    missing.open({ status: 404 });
    expect(missing.el().textContent).toContain('introuvable');
    TestBed.resetTestingModule();

    const offline = setup([Permission.AgendaVoir]);
    offline.open({ status: 0 });
    expect(offline.el().textContent).toContain('Connexion requise');
    expect(offline.el().textContent).toContain('Réessayer');
  });

  it('« Réessayer » relit la fiche en ignorant la mémoire', () => {
    const { http, fixture, el, open } = setup([Permission.AgendaVoir]);
    open({ status: 500 });
    Array.from(el().querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent?.includes('Réessayer'))!.click();
    http.expectOne(`/api/patients/${CODE}/summary`).flush(summary());
    fixture.detectChanges();
    expect(el().textContent).not.toContain('n’a pas pu être chargée');
  });
});
