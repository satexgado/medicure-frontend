import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, of, switchMap } from 'rxjs';
import { Cim10, ConsultationPatch } from '../../data/medical.model';
import { MedicalService } from '../../data/medical.service';
import { ConsultationStore } from '../consultation.store';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

type TextField = 'motif' | 'histoire' | 'examen' | 'hypotheses' | 'conclusion';

/** Onglet « Examen » : modèle de consultation, constantes du jour, motif, histoire, examen, diagnostic CIM-10, conclusion. */
@Component({
  imports: [IconComponent],
  selector: 'app-exam-tab',
  templateUrl: './exam-tab.component.html',
  styleUrl: './exam-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExamTabComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly api = inject(MedicalService);

  protected readonly dxQuery = signal('');
  protected readonly dxResults = signal<Cim10[]>([]);

  protected readonly c = this.store.data;
  protected readonly extraFields = computed(() => {
    const c = this.c();
    return c ? (c.model_fields_spec[c.model] ?? []) : [];
  });

  /** Six tuiles de constantes ; une valeur hors norme (calculée par le serveur) est signalée en ambre. */
  protected readonly tiles = computed(() => {
    const v = this.c()?.today_vitals;
    if (!v) return [];
    const num = (n: number | null, unit = '') => (n === null ? '—' : `${String(n).replace('.', ',')}${unit}`);
    return [
      { label: 'TA', value: v.systolic !== null ? `${num(v.systolic)}/${num(v.diastolic)}` : '—', warn: !!v.flags.blood_pressure },
      { label: 'FC', value: num(v.pulse, ' bpm'), warn: !!v.flags.pulse },
      { label: 'Température', value: num(v.temperature, ' °C'), warn: !!v.flags.temperature },
      { label: 'FR', value: num(v.respiratory_rate, ' /min'), warn: !!v.flags.respiratory_rate },
      { label: 'SpO2', value: num(v.spo2, ' %'), warn: !!v.flags.spo2 },
      { label: 'Poids', value: num(v.weight_kg, ' kg'), warn: false },
    ];
  });

  constructor() {
    toObservable(this.dxQuery)
      .pipe(
        debounceTime(200),
        switchMap((q) => this.api.cim10(q).pipe(catchError(() => of([] as Cim10[])))),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((list) => this.dxResults.set(list.slice(0, 5)));
  }

  /** Enregistre un champ texte quand on le quitte (même comportement que la maquette : « onChange »). */
  protected saveText(field: TextField, event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    if (value !== (this.c()?.[field] ?? '')) this.store.patch({ [field]: value } as ConsultationPatch);
  }

  protected setModel(model: string): void {
    if (model !== this.c()?.model) this.store.patch({ model });
  }

  /** Valeur d'un champ propre au modèle (vide s'il n'a jamais été renseigné). */
  protected extra(label: string): string {
    return this.c()?.model_fields[label] ?? '';
  }

  protected saveExtra(label: string, event: Event): void {
    const c = this.c();
    if (!c) return;
    const value = (event.target as HTMLInputElement).value;
    if (value !== (c.model_fields[label] ?? '')) this.store.patch({ model_fields: { ...c.model_fields, [label]: value } });
  }

  protected pickDx(d: Cim10): void {
    this.store.patch({ diagnosis_code: d.code });
    this.dxQuery.set('');
  }

  protected clearDx(): void {
    this.store.patch({ diagnosis_code: null });
  }
}
