import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { VitalKey, VitalsInput } from '../data/nursing.model';
import { NursingStore } from '../data/nursing.store';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PatientLinkDirective } from '../../../shared/patient-drawer/patient-link.directive';

interface Def {
  key: VitalKey;
  label: string;
  unit: string;
}

const DEFS: Def[] = [
  { key: 'systolic', label: 'TA systolique', unit: 'cmHg' },
  { key: 'diastolic', label: 'TA diastolique', unit: 'cmHg' },
  { key: 'pulse', label: 'Pouls', unit: 'bpm' },
  { key: 'temperature', label: 'Température', unit: '°C' },
  { key: 'respiratory_rate', label: 'Fréq. resp.', unit: '/min' },
  { key: 'spo2', label: 'SpO2', unit: '%' },
  { key: 'weight_kg', label: 'Poids', unit: 'kg' },
  { key: 'height_cm', label: 'Taille', unit: 'cm' },
  { key: 'glucose_gl', label: 'Glycémie', unit: 'g/L' },
];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'];
const MAX_LENGTH = 5;

const num = (s: string | undefined): number | null => {
  if (s === undefined || s === '') return null;
  const n = parseFloat(s.replace(',', '.'));
  return Number.isNaN(n) ? null : n;
};

/** Saisie des constantes au pavé numérique : valeurs hors norme signalées, jamais bloquées ; IMC calculé. */
@Component({
  imports: [PatientLinkDirective, IconComponent],
  selector: 'app-constantes',
  templateUrl: './constantes.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConstantesComponent {
  protected readonly store = inject(NursingStore);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Patient demandé dans l'adresse (?patient=MED-…). */
  readonly patient = input<string>();
  /** Intégré à l'écran « Patient » : pas de sélecteur ni de titre (le bandeau du patient les remplace). */
  readonly embedded = input(false);

  protected readonly keys = KEYS;
  protected readonly pains = Array.from({ length: 11 }, (_, i) => i);
  protected readonly canSave = computed(() => this.auth.hasPermission(Permission.DossierMedicalModifier));

  private readonly picked = signal<string | null>(null);
  protected readonly code = computed(() => this.picked() ?? this.patient() ?? this.store.patients()[0]?.code ?? null);
  protected readonly current = computed(() => this.store.patients().find((p) => p.code === this.code()) ?? null);
  protected readonly active = signal<VitalKey>('systolic');
  protected readonly values = signal<Partial<Record<VitalKey, string>>>({});
  protected readonly pain = signal<number | null>(null);
  protected readonly busy = signal(false);

  protected readonly tiles = computed(() => {
    const history = this.store.histories()[this.code() ?? ''];
    const norms = history?.norms ?? {};
    const last = history?.rows.find((r) => r.status !== 'superseded');
    return DEFS.map((d) => {
      const raw = this.values()[d.key] ?? '';
      const n = num(raw);
      const [lo, hi] = norms[d.key] ?? [null, null];
      const below = n !== null && lo !== null && n < lo;
      const above = n !== null && hi !== null && n > hi;
      const prev = last ? last[d.key as keyof typeof last] : null;
      return { ...d, before: typeof prev === 'number' ? String(prev).replace('.', ',') : null, display: raw === '' ? '—' : raw, flag: below ? 'En dessous de la norme' : above ? 'Au-dessus de la norme' : '', out: below || above };
    });
  });

  protected readonly bmi = computed(() => {
    const w = num(this.values().weight_kg);
    const h = num(this.values().height_cm);
    return w && h ? (w / (h / 100) ** 2).toFixed(1).replace('.', ',') : '—';
  });
  protected readonly activeDef = computed(() => DEFS.find((d) => d.key === this.active())!);
  protected readonly hasValue = computed(() => DEFS.some((d) => num(this.values()[d.key]) !== null));

  constructor() {
    void this.store.loadPatients();
    effect(() => {
      const code = this.code();
      if (code) void this.store.loadVitals(code);
    });
  }

  protected choose(code: string): void {
    this.picked.set(code);
    this.values.set({});
    this.pain.set(null);
  }

  protected press(k: string): void {
    this.values.update((v) => {
      let cur = v[this.active()] ?? '';
      if (k === '⌫') cur = cur.slice(0, -1);
      else if (k === ',') cur = cur.includes(',') ? cur : cur === '' ? '0,' : `${cur},`;
      else if (cur.length < MAX_LENGTH) cur += k;
      return { ...v, [this.active()]: cur };
    });
  }

  protected async save(): Promise<void> {
    const code = this.code();
    const patient = this.current();
    if (!code || !patient || !this.hasValue() || this.busy()) return;
    const payload: VitalsInput = { pain: this.pain() };
    for (const d of DEFS) payload[d.key] = num(this.values()[d.key]);

    this.busy.set(true);
    const ok = await this.store.saveVitals(code, patient.nom_complet, payload);
    this.busy.set(false);
    // Après la saisie, on montre la tendance : même écran « Patient », onglet Courbes.
    if (ok) void this.router.navigate(['/infirmier/patient', code], { queryParams: { onglet: 'courbes' } });
  }
}
