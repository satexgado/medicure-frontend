import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { debounceTime, map, of, startWith, switchMap } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate, parseFrDate } from '../../../core/utils/date.util';
import { CouvertureType, Patient, PatientForm, Sexe } from '../data/patient.model';
import { PatientsService } from '../data/patients.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const COVERS: CouvertureType[] = ['Aucune', 'Mutuelle', 'Assurance', 'Convention'];

/** Même normalisation que le serveur : sans accents, sans espaces, minuscules. */
const norm = (s: string | null | undefined): string =>
  (s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s/g, '');

interface CompareRow {
  label: string;
  a: string;
  b: string;
  same: boolean;
}

/**
 * Écran « Nouveau dossier patient » (saisie + alerte de doublon pendant la frappe) et, avec un identifiant dans l'adresse
 * (`/patients/:code/modifier`), correction de la fiche existante : même formulaire pré-rempli, sans alerte de doublon.
 */
@Component({
  selector: 'app-patient-create',
  imports: [IconComponent, ReactiveFormsModule, RouterLink],
  templateUrl: './patient-create.component.html',
  styleUrl: './patient-create.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientCreateComponent {
  private readonly patients = inject(PatientsService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  /** Identifiant du dossier à corriger (paramètre de route) ; absent : création. */
  readonly code = input<string>();
  protected readonly editing = computed(() => !!this.code());
  /** Fiche chargée pour la correction ; null tant qu'elle n'est pas arrivée. */
  protected readonly loaded = signal<Patient | null>(null);
  protected readonly loadFailed = signal(false);

  protected readonly covers = COVERS;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    nom: inject(ActivatedRoute).snapshot.queryParamMap.get('nom')?.toUpperCase() ?? '',
    prenoms: '',
    // Aucun sexe pré-sélectionné : un choix que personne n'a fait ne doit pas devenir une donnée du dossier.
    sexe: null as Sexe,
    dob: '',
    age: '',
    tel: '',
    quartier: '',
    repere: '',
    urgNom: '',
    urgTel: '',
    cover: 'Aucune' as CouvertureType,
    org: '',
    num: '',
  });

  protected readonly nextCode = toSignal(this.patients.nextCode().pipe(map((r) => r.code)), { initialValue: '' });
  protected readonly similar = signal<Patient[]>([]);
  protected readonly dupIdx = signal(0);
  /** « nouveau_patient » : l'agent a confirmé qu'il ne s'agit pas d'un doublon ; réinitialisé si nom, prénoms ou téléphone changent. */
  protected readonly decision = signal<'nouveau_patient' | null>(null);
  protected readonly saving = signal(false);
  protected readonly serverErrors = signal<string[]>([]);

  private readonly value = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), { initialValue: this.form.getRawValue() });

  protected readonly showDup = computed(() => this.similar().length > 0 && this.decision() !== 'nouveau_patient');
  protected readonly dupDismissed = computed(() => this.similar().length > 0 && this.decision() === 'nouveau_patient');
  protected readonly current = computed(() => this.similar()[Math.min(this.dupIdx(), this.similar().length - 1)] ?? null);
  protected readonly hasCover = computed(() => this.value().cover !== 'Aucune');

  protected readonly birthDate = computed(() => parseFrDate(this.value().dob ?? ''));
  protected readonly birthInvalid = computed(() => !!(this.value().dob ?? '').trim() && this.birthDate() === null);
  protected readonly ageValue = computed(() => {
    const n = Number((this.value().age ?? '').trim());
    return (this.value().age ?? '').trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 130 ? n : null;
  });

  protected readonly valid = computed(() => {
    const v = this.value();
    return !!(v.nom?.trim() && v.prenoms?.trim() && v.sexe && v.tel?.trim() && (this.birthDate() || this.ageValue() !== null));
  });
  protected readonly canSave = computed(() => this.valid() && !this.showDup() && !this.saving() && (!this.editing() || this.loaded() !== null));
  protected readonly saveHint = computed(() => {
    if (this.showDup()) return "Répondez d'abord à l'alerte de doublon";
    return this.valid() ? '' : 'Champs obligatoires : nom, prénoms, sexe, téléphone, naissance ou âge';
  });

  protected readonly rows = computed<CompareRow[]>(() => {
    const d = this.current();
    const v = this.value();
    if (!d) return [];
    const typed = (s: string | undefined) => (s?.trim() ? s.trim() : '—');
    const rows: [string, string, string][] = [
      ['Nom', typed(v.nom), d.nom],
      ['Prénoms', typed(v.prenoms), d.prenoms],
      ['Sexe', v.sexe === 'F' ? 'Femme' : v.sexe === 'M' ? 'Homme' : '—', d.sexe === 'F' ? 'Femme' : d.sexe === 'M' ? 'Homme' : '—'],
      ['Naissance', this.birthDate() ? formatDate(this.birthDate()) : this.ageValue() !== null ? `${this.ageValue()} ans (estimé)` : '—', `${formatDate(d.date_naissance)} · ${d.age ?? '—'} ans`],
      ['Téléphone', typed(v.tel), d.telephone],
      ['Quartier', typed(v.quartier), d.quartier ?? '—'],
    ];
    return rows.map(([label, a, b]) => ({
      label, a, b,
      same: a !== '—' && (norm(a) === norm(b) || (label === 'Prénoms' && norm(b).startsWith(norm(a)))),
    }));
  });

  constructor() {
    this.form.valueChanges
      .pipe(
        startWith(this.form.getRawValue()),
        map((v) => ({ nom: (v.nom ?? '').trim(), prenoms: (v.prenoms ?? '').trim(), tel: (v.tel ?? '').trim() })),
        debounceTime(300),
        switchMap(({ nom, prenoms, tel }) => {
          // En correction, le dossier existe déjà : pas d'alerte de doublon (elle le proposerait lui-même).
          const enough = !this.editing() && (norm(nom).length >= 3 || tel.replace(/\D/g, '').length >= 6);
          return enough ? this.patients.duplicates(nom, prenoms, tel) : of([] as Patient[]);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((list) => {
        this.similar.set(list);
        this.dupIdx.set(0);
      });

    // Correction : la fiche est chargée une fois, puis le formulaire est pré-rempli.
    effect(() => {
      const code = this.code();
      if (code) untracked(() => this.load(code));
    });

    // Nom, prénoms ou téléphone modifiés : la décision précédente ne vaut plus.
    let identity = '';
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((v) => {
      const next = `${norm(v.nom)}|${norm(v.prenoms)}|${(v.tel ?? '').replace(/\D/g, '')}`;
      if (next !== identity) {
        identity = next;
        this.decision.set(null);
      }
    });
  }

  private load(code: string): void {
    this.patients.get(code).subscribe({
      next: (p) => {
        this.form.patchValue({
          nom: p.nom, prenoms: p.prenoms, sexe: p.sexe,
          // Âge estimé : on garde l'âge ; sinon la date de naissance au format de saisie.
          dob: p.age_estime || !p.date_naissance ? '' : formatDate(p.date_naissance),
          age: p.age_estime && p.age !== null ? String(p.age) : '',
          tel: p.telephone ?? '', quartier: p.quartier ?? '', repere: p.repere ?? '',
          urgNom: p.urgence_nom ?? '', urgTel: p.urgence_tel ?? '',
          cover: p.couverture.type, org: p.couverture.organisme ?? '', num: p.couverture.numero_adherent ?? '',
        });
        this.loaded.set(p);
      },
      error: () => this.loadFailed.set(true),
    });
  }

  protected setSexe(sexe: Sexe): void {
    this.form.controls.sexe.setValue(sexe);
  }

  protected setCover(cover: CouvertureType): void {
    this.form.controls.cover.setValue(cover);
  }

  protected selectDup(i: number): void {
    this.dupIdx.set(i);
  }

  protected sameAsExisting(): void {
    const d = this.current();
    if (!d) return;
    this.toast.success(`Dossier existant ouvert : ${d.nom_complet}. Aucun doublon créé.`);
    void this.router.navigate(['/patients', d.code]);
  }

  protected confirmNew(): void {
    this.decision.set('nouveau_patient');
  }

  protected save(): void {
    if (!this.canSave()) return;
    const v = this.form.getRawValue();
    const payload: PatientForm = {
      nom: v.nom.trim(),
      prenoms: v.prenoms.trim(),
      sexe: v.sexe,
      date_naissance: this.birthDate(),
      age_estime: this.birthDate() ? null : this.ageValue(),
      telephone: v.tel.trim(),
      quartier: v.quartier.trim(),
      repere: v.repere.trim(),
      urgence_nom: v.urgNom.trim(),
      urgence_tel: v.urgTel.trim(),
      couverture_type: v.cover,
      organisme: v.cover === 'Aucune' ? '' : v.org.trim(),
      numero_adherent: v.cover === 'Aucune' ? '' : v.num.trim(),
      ...(this.decision() ? { duplicate_decision: this.decision()! } : {}),
    };

    this.saving.set(true);
    this.serverErrors.set([]);
    const code = this.code();
    (code ? this.patients.update(code, payload) : this.patients.create(payload)).subscribe({
      next: (p) => {
        this.toast.success(code ? `Fiche mise à jour : ${p.nom_complet}.` : `Dossier créé : ${p.nom_complet} · identifiant ${p.code}.`);
        void this.router.navigate(['/patients', p.code]);
      },
      error: (e: HttpErrorResponse) => {
        this.saving.set(false);
        if (e.status === 409 && Array.isArray(e.error?.duplicates)) {
          this.similar.set(e.error.duplicates); // un doublon est apparu entre la saisie et l'enregistrement
          this.decision.set(null);
          return;
        }
        const errors = e.error?.errors ? (Object.values(e.error.errors) as string[][]).flat() : [];
        this.serverErrors.set(errors.length ? errors : ["L'enregistrement n'a pas abouti. Réessayez."]);
      },
    });
  }
}
