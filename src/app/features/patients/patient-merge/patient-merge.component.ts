import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { formatDate, formatDateTime } from '../../../core/utils/date.util';
import { ConfirmModalComponent } from '../../../shared/ui/confirm-modal/confirm-modal.component';
import { DuplicateReport, MergePicks, Patient } from '../data/patient.model';
import { PatientsService } from '../data/patients.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

interface MergeRow {
  key: string;
  label: string;
  a: string;
  b: string;
  diff: boolean;
}

const birth = (p: Patient) => (p.date_naissance ? formatDate(p.date_naissance) : p.age_estime ? `${p.age} ans (estimé)` : '—');
const urgence = (p: Patient) => (p.urgence_nom ? `${p.urgence_nom}${p.urgence_tel ? ' · ' + p.urgence_tel : ''}` : '—');
const couverture = (p: Patient) => (p.couverture.type === 'Aucune' ? 'Aucune' : `${p.couverture.type}${p.couverture.organisme ? ' ' + p.couverture.organisme : ''}`);

/** Écran « Fusion de deux dossiers » : A est conservé, B est rattaché ; on choisit la valeur à garder champ par champ. */
@Component({
  selector: 'app-patient-merge',
  imports: [IconComponent, RouterLink, ConfirmModalComponent],
  templateUrl: './patient-merge.component.html',
  styleUrl: './patient-merge.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientMergeComponent {
  private readonly patients = inject(PatientsService);
  private readonly toast = inject(ToastService);

  protected readonly formatDateTime = formatDateTime;
  protected readonly formatDate = formatDate;

  protected readonly reports = signal<DuplicateReport[] | null>(null);
  protected readonly index = signal(0);
  protected readonly picks = signal<MergePicks>({});
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly mergedInto = signal<Patient | null>(null);

  protected readonly report = computed(() => this.reports()?.[this.index()] ?? null);
  protected readonly rows = computed<MergeRow[]>(() => {
    const r = this.report();
    if (!r) return [];
    const a = r.kept;
    const b = r.merged;
    const pairs: [string, string, string, string][] = [
      ['nom', 'Nom', a.nom, b.nom],
      ['prenoms', 'Prénoms', a.prenoms, b.prenoms],
      ['date_naissance', 'Date de naissance', birth(a), birth(b)],
      ['telephone', 'Téléphone', a.telephone, b.telephone],
      ['quartier', 'Quartier', a.quartier ?? '—', b.quartier ?? '—'],
      ['repere', 'Repère', a.repere ?? '—', b.repere ?? '—'],
      ['urgence', "Contact d'urgence", urgence(a), urgence(b)],
      ['couverture', 'Couverture', couverture(a), couverture(b)],
    ];
    return pairs.map(([key, label, va, vb]) => ({ key, label, a: va, b: vb, diff: va !== vb }));
  });
  protected readonly done = computed(() => this.mergedInto() !== null);

  constructor() {
    this.load();
  }

  protected pick(key: string, side: 'A' | 'B'): void {
    if (this.done()) return;
    this.picks.update((p) => ({ ...p, [key]: side }));
  }

  protected chosen(key: string): 'A' | 'B' {
    return this.picks()[key] ?? 'A';
  }

  protected select(i: number): void {
    this.index.set(i);
    this.picks.set({});
    this.mergedInto.set(null);
  }

  protected ask(): void {
    if (!this.done()) this.confirming.set(true);
  }

  protected doMerge(): void {
    const r = this.report();
    if (!r || this.busy()) return;
    this.busy.set(true);
    const picks = Object.fromEntries(this.rows().filter((row) => row.diff).map((row) => [row.key, this.chosen(row.key)])) as MergePicks;
    this.patients.merge(r.kept.code, r.merged.code, picks).subscribe({
      next: (kept) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.mergedInto.set(kept);
        this.toast.success("Fusion effectuée et tracée dans l'historique.");
        this.patients.refreshPendingDuplicates();
        this.load(false);
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.confirming.set(false);
        this.toast.error(e.error?.message ?? "La fusion n'a pas abouti.");
      },
    });
  }

  private load(resetIndex = true): void {
    this.patients.duplicateReports().subscribe({
      next: (list) => {
        this.reports.set(list);
        this.patients.pendingDuplicates.set(list.length);
        if (resetIndex) this.index.set(0);
      },
      error: () => this.reports.set([]),
    });
  }
}
