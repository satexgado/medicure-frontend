import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ToastService } from '../../../core/services/toast.service';
import { Consultation, ConsultationPatch, Drug, PlanItem, PlanPayload, PrescriptionLine } from '../data/medical.model';
import { MedicalService } from '../data/medical.service';

export type ConsultationTab = 'exam' | 'ordo' | 'lab' | 'img' | 'plan' | 'courrier' | 'close';

/** État d'une consultation partagé par ses six onglets (fourni au niveau de la route). */
@Injectable()
export class ConsultationStore {
  private readonly api = inject(MedicalService);
  private readonly toast = inject(ToastService);

  readonly data = signal<Consultation | null>(null);
  readonly failed = signal(false);
  readonly tab = signal<ConsultationTab>('exam');
  readonly busy = signal(false);
  /** Heure du dernier enregistrement réussi (« Enregistré automatiquement à HH:MM »). */
  readonly savedAt = signal<string | null>(null);
  /** Modale de confirmation de la clôture (geste irréversible). */
  readonly confirmClose = signal(false);
  /** Étendue de l'aperçu des soins (24 h ou 72 h). */
  readonly range = signal(24);
  /** Analyses cochées : mise à jour immédiate à l'écran, envoyée au serveur après une courte pause. */
  readonly selectedTests = signal<string[]>([]);
  readonly urgent = signal(false);
  /** Renseignements cliniques joints à la demande d'analyses (facultatifs). */
  readonly clinicalInfo = signal('');
  private labTimer: ReturnType<typeof setTimeout> | null = null;

  readonly readOnly = computed(() => {
    const c = this.data();
    return !c || c.status === 'cloturee' || !c.can_modify;
  });

  load(id: number): void {
    this.api.consultation(id, this.range()).subscribe({
      next: (c) => {
        this.apply(c);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }

  setTab(tab: ConsultationTab): void {
    this.tab.set(tab);
  }

  /** Recharge la consultation après une action faite hors du store (demande d'imagerie…). */
  refresh(): void {
    const id = this.id();
    if (id !== null) this.load(id);
  }

  patch(patch: ConsultationPatch): void {
    const id = this.id();
    if (id === null || this.readOnly()) return;
    this.run(this.api.update(id, patch));
  }

  // ---- Ordonnance ----
  addDrug(drug: Drug): void {
    this.act((id) => this.api.addLine(id, drug.id));
  }

  updatePosology(line: PrescriptionLine, value: string): void {
    this.act(() => this.api.updateLine(line.id, value), 'Prescription validée modifiée : historique conservé.', this.data()?.prescription.validated_at != null);
  }

  removeLine(line: PrescriptionLine): void {
    this.act(() => this.api.removeLine(line.id));
  }

  override(line: PrescriptionLine, reason: string): void {
    this.act(() => this.api.overrideAllergy(line.id, reason));
  }

  validatePrescription(): void {
    this.act((id) => this.api.validatePrescription(id), 'Ordonnance validée. Toute modification sera historisée.');
  }

  // ---- Analyses ----
  toggleTest(code: string): void {
    if (this.readOnly()) return;
    this.selectedTests.update((s) => (s.includes(code) ? s.filter((c) => c !== code) : [...s, code]));
    this.scheduleLabSync();
  }

  setUrgent(value: boolean): void {
    if (this.readOnly()) return;
    this.urgent.set(value);
    this.scheduleLabSync();
  }

  setClinicalInfo(value: string): void {
    if (this.readOnly()) return;
    this.clinicalInfo.set(value);
    this.scheduleLabSync();
  }

  private scheduleLabSync(): void {
    if (this.labTimer) clearTimeout(this.labTimer);
    this.labTimer = setTimeout(() => {
      this.labTimer = null;
      this.act((id) => this.api.syncLab(id, this.selectedTests(), this.urgent(), this.clinicalInfo()));
    }, 350);
  }

  // ---- Plan de soins ----
  setRange(range: number): void {
    this.range.set(range);
    const id = this.id();
    if (id === null) return;
    this.api.carePlan(id, range).subscribe((plan) => this.data.update((c) => (c ? { ...c, plan } : c)));
  }

  addConsigne(payload: PlanPayload, onDone?: () => void): void {
    this.act((id) => this.api.addConsigne(id, payload), 'Consigne ajoutée : elle apparaîtra sur la tablette infirmière.', true, onDone);
  }

  stopConsigne(item: PlanItem, reason: string, onDone?: () => void): void {
    this.act(() => this.api.stopConsigne(item.id, reason), 'Consigne arrêtée. Les infirmiers sont prévenus.', true, onDone);
  }

  modifyConsigne(item: PlanItem, reason: string, onDone?: () => void): void {
    // Maquette : « fréquence doublée ». Toutes les 6 h → 3 h n'existe pas : on prend la fréquence disponible la plus proche (≥ 2 h).
    const nextEvery = item.mode === 'freq' ? this.halved(item.every_hours ?? 6) : 6;
    this.act(
      () => this.api.modifyConsigne(item.id, { mode: 'freq', every_hours: nextEvery, at_time: null, reason }),
      'Consigne modifiée. Historique conservé.', true, onDone,
    );
  }

  /** Plus grande fréquence autorisée (2, 4, 6, 8, 12 h) inférieure ou égale à la moitié de l'actuelle. */
  halved(every: number): number {
    const allowed = [2, 4, 6, 8, 12];
    const target = every / 2;
    return [...allowed].reverse().find((h) => h <= target) ?? 2;
  }

  // ---- Courrier et clôture ----
  saveDocument(type: string, recipient: string, body: string): void {
    this.act((id) => this.api.saveDocument(id, type, recipient, body));
  }

  close(onDone?: () => void): void {
    this.act((id) => this.api.close(id), 'Consultation clôturée. Les actes sont transmis à la caisse.', true, onDone);
  }

  // ---- Interne ----
  private id(): number | null {
    return this.data()?.id ?? null;
  }

  private act(make: (id: number) => Observable<Consultation>, success?: string, announce = true, onDone?: () => void): void {
    const id = this.id();
    if (id === null) return;
    this.run(make(id), announce ? success : undefined, onDone);
  }

  private run(request: Observable<Consultation>, success?: string, onDone?: () => void): void {
    this.busy.set(true);
    request.subscribe({
      next: (c) => {
        this.busy.set(false);
        this.apply(c);
        if (success) this.toast.success(success);
        onDone?.();
      },
      error: (e: HttpErrorResponse) => {
        this.busy.set(false);
        this.toast.error(e.error?.message ?? "L'action n'a pas abouti.");
        const id = this.id();
        if (id !== null) this.load(id); // resynchronise l'écran avec le serveur
      },
    });
  }

  private apply(c: Consultation): void {
    const previous = this.data();
    if (previous) this.savedAt.set(new Date().toTimeString().slice(0, 5)); // une réponse après une modification = enregistrement
    // Les réponses de modification ne rappellent pas `can_modify` : on garde la valeur connue.
    const merged = { ...c, can_modify: c.can_modify ?? previous?.can_modify ?? false };
    this.data.set(merged);
    // Une sélection d'analyses en attente d'envoi n'est pas écrasée par la réponse d'une autre action.
    if (this.labTimer === null) {
      this.selectedTests.set(merged.lab.selected);
      this.urgent.set(merged.lab.urgent);
      this.clinicalInfo.set(merged.lab.clinical_info ?? '');
    }

    // L'aperçu du plan suit l'étendue choisie (les modifications renvoient 24 h par défaut).
    if (this.range() !== merged.plan.range) {
      this.api.carePlan(merged.id, this.range()).subscribe((plan) => this.data.update((d) => (d ? { ...d, plan } : d)));
    }
  }
}
