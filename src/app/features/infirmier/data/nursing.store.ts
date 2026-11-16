import { Permission } from '../../../core/models/auth/permission.enum';
import { durationText } from '../../../core/utils/time.util';
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ConnectivityService } from '../../../core/services/connectivity.service';
import { ToastService } from '../../../core/services/toast.service';
import { fromMinutes, toMinutes } from '../../../core/utils/time.util';
import {
  NursePatient, NurseTask, SyncConflictView, TaskResult, Transmission, VitalRow, VitalsHistory, VitalsInput,
} from './nursing.model';
import { NursingService } from './nursing.service';
import { OfflineQueueService, QueuedKind } from './offline-queue.service';

const CACHE = 'medicure.nursing.cache.';

/** « 2026-10-29 09:12:00 » à l'heure du poste : l'heure du geste, distincte de l'heure d'enregistrement du serveur. */
function localStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function errorText(e: unknown): string {
  const err = e as HttpErrorResponse;
  const first = err?.error?.errors ? Object.values(err.error.errors as Record<string, string[]>)[0]?.[0] : null;
  return first ?? err?.error?.message ?? 'La saisie a été refusée.';
}

interface Dispatch<T> {
  kind: QueuedKind;
  url: string;
  body: Record<string, unknown>;
  label: string;
  patientCode: string;
  taskId?: number;
  /** Effet immédiat sur l'écran quand la saisie est gardée sur la tablette. */
  optimistic: () => void;
  /** Effet une fois le serveur ayant répondu. */
  confirmed: (result: T) => void;
  queuedMessage: string;
  doneMessage: string;
}

/** État partagé de l'espace Infirmier : lectures (avec copie locale), saisies en ligne ou mises en file, synchronisation. */
@Injectable({ providedIn: 'root' })
export class NursingStore {
  private readonly api = inject(NursingService);
  private readonly auth = inject(AuthService);
  private readonly conn = inject(ConnectivityService);
  private readonly queue = inject(OfflineQueueService);
  private readonly toast = inject(ToastService);

  readonly today = signal('');
  readonly now = signal('');
  readonly loaded = signal(false);
  readonly failed = signal(false);
  /** Le serveur a refusé une lecture (droit manquant) : l'écran l'explique au lieu de rester vide ou de dire « aucune donnée ». */
  readonly denied = signal(false);
  readonly syncing = signal(false);
  readonly lastSynced = signal(0);

  private readonly rawTasks = signal<NurseTask[]>([]);
  readonly patients = signal<NursePatient[]>([]);
  /** Bandeaux lus patient par patient (l'écran « Patient » s'ouvre aussi pour qui n'a pas de soin aujourd'hui). */
  readonly banners = signal<Record<string, NursePatient>>({});
  readonly transmissions = signal<Transmission[]>([]);
  readonly histories = signal<Record<string, VitalsHistory>>({});

  /**
   * Nom d'un patient pour le libellé d'une saisie (file hors ligne, transmission affichée). La liste « patients ayant un soin aujourd'hui »
   * n'est PAS la liste de ceux pour qui l'on peut saisir : un patient arrivé pour une consultation n'y figure pas, et ses constantes se
   * prennent quand même (le serveur accepte tout dossier). On lit donc aussi le bandeau de l'écran « Patient » et l'historique chargé.
   */
  patientName(code: string): string {
    return this.patients().find((p) => p.code === code)?.nom_complet ?? this.banners()[code]?.nom_complet ?? this.histories()[code]?.patient?.nom_complet ?? code;
  }
  readonly conflicts = signal<SyncConflictView[]>([]);

  /** Saisies de ce soignant qui attendent d'être envoyées. */
  readonly mine = computed(() => this.queue.pending().filter((i) => i.userId === this.auth.user()?.id));
  readonly failures = computed(() => this.queue.failed().filter((i) => i.userId === this.auth.user()?.id));
  readonly pendingCount = computed(() => this.mine().length);
  readonly online = this.conn.online;

  /** Les soins, avec la mention « non synchronisé » pour ceux dont la saisie attend d'être envoyée. */
  readonly tasks = computed(() => {
    const waiting = new Set(this.mine().map((i) => i.taskId).filter((id): id is number => id !== undefined));
    return this.rawTasks().map((t) => (waiting.has(t.id) ? { ...t, unsynced: true } : t));
  });
  readonly lateCount = computed(() => this.rawTasks().filter((t) => t.status === 'À faire' && t.late_minutes > 0).length);
  /** Premier soin en retard (le plus en retard), pour l'accueil. */
  readonly firstLate = computed(() => {
    const t = this.rawTasks().filter((x) => x.status === 'À faire' && x.late_minutes > 0).sort((a, b) => b.late_minutes - a.late_minutes)[0];
    return t ? `${t.patient.room} · ${t.acte} · +${durationText(t.late_minutes)}` : null;
  });
  readonly todoCount = computed(() => this.rawTasks().filter((t) => t.status === 'À faire').length);

  constructor() {
    // Retour du réseau : envoi automatique de la file.
    effect(() => {
      if (this.conn.online() && this.pendingCount() > 0 && !untracked(() => this.syncing())) void this.sync();
    });
    // Déconnexion : la copie locale des dossiers ne reste pas sur le poste (la file, elle, reste à son auteur).
    effect(() => {
      if (this.auth.user() === null) untracked(() => this.forget());
    });
  }

  // ---- Lectures (avec copie locale pour le hors ligne) ----

  async loadTasks(): Promise<void> {
    await this.read(this.api.tasks(), 'tasks', (r) => {
      this.today.set(r.now.date);
      this.now.set(r.now.time);
      this.rawTasks.set(r.tasks);
    });
    this.loaded.set(true);
  }

  async loadPatients(): Promise<void> {
    await this.read(this.api.patients(), 'patients', (r) => this.patients.set(r));
  }

  async loadBanner(code: string): Promise<void> {
    await this.read(this.api.patient(code), `banner.${code}`, (r) => this.banners.update((b) => ({ ...b, [code]: r })));
  }

  async loadTransmissions(): Promise<void> {
    await this.read(this.api.transmissions(), 'transmissions', (r) => this.transmissions.set(r));
  }

  async loadVitals(code: string): Promise<void> {
    await this.read(this.api.vitals(code), `vitals.${code}`, (r) => this.histories.update((h) => ({ ...h, [code]: r })));
  }

  async loadConflicts(): Promise<void> {
    // Les conflits de synchronisation se lisent avec `dossier_medical.modifier` (comme les saisies qui les créent) : sans ce droit, l'appel serait refusé (403) pour rien.
    if (!this.auth.hasPermission(Permission.DossierMedicalModifier)) return;
    try {
      this.conflicts.set(await firstValueFrom(this.api.conflicts()));
    } catch {
      // Hors ligne : on garde ce qu'on sait déjà.
    }
  }

  private async read<T>(request: Observable<T>, key: string, apply: (r: T) => void): Promise<void> {
    try {
      const data = await firstValueFrom(request);
      apply(data);
      this.failed.set(false);
      this.denied.set(false);
      this.cacheSet(key, data);
    } catch (e) {
      if ((e as HttpErrorResponse).status === 403) {
        this.denied.set(true);
        return;
      }
      if ((e as HttpErrorResponse).status === 0) this.conn.markUnreachable();
      const cached = this.cacheGet<T>(key);
      if (cached) apply(cached);
      else this.failed.set(true);
    }
  }

  // ---- Soins ----

  markDone(task: NurseTask): Promise<boolean> {
    return this.act(task, 'done', {}, 'Soin marqué fait', 'Soin enregistré sur la tablette.',
      (at) => ({ status: 'Fait', by: this.me(), at }));
  }

  markNotDone(task: NurseTask, reason: string, detail: string): Promise<boolean> {
    return this.act(task, 'not-done', { reason, detail: detail || undefined }, 'Soin noté non fait. Le médecin est informé.', 'Soin noté non fait sur la tablette.',
      () => ({ status: 'Non fait', reason: detail ? `${reason} · ${detail}` : reason }));
  }

  postpone(task: NurseTask, reason: string, detail: string, delay: number): Promise<boolean> {
    const next = fromMinutes(Math.max(toMinutes(this.clock()), toMinutes(task.time)) + delay);
    return this.act(task, 'postpone', { reason, detail: detail || undefined, delay }, 'Soin reporté. Le médecin voit le motif.', 'Report enregistré sur la tablette.',
      () => ({ status: 'Reporté', reason: detail ? `${reason} · ${detail}` : reason, rescheduled_to: next }));
  }

  private act(task: NurseTask, kind: 'done' | 'not-done' | 'postpone', extra: Record<string, unknown>, doneMessage: string, queuedMessage: string,
              patch: (at: string) => Partial<NurseTask>): Promise<boolean> {
    return this.dispatch<TaskResult>({
      kind, url: `/care-tasks/${task.id}/${kind}`, body: extra, patientCode: task.patient.code, taskId: task.id,
      label: `${task.acte} · ${task.patient.nom_complet}`,
      optimistic: () => this.patchTask(task.id, patch(this.clock())),
      confirmed: (r) => this.patchTask(task.id, { status: r.status, by: r.by, at: r.at, reason: r.reason, rescheduled_to: r.rescheduled_to }),
      doneMessage, queuedMessage,
    });
  }

  private patchTask(id: number, patch: Partial<NurseTask>): void {
    this.rawTasks.update((list) => list.map((t) => (t.id === id ? { ...t, ...patch, late_minutes: 0 } : t)));
  }

  // ---- Constantes et transmissions ----

  saveVitals(code: string, patientName: string, values: VitalsInput): Promise<boolean> {
    return this.dispatch<VitalRow>({
      kind: 'vitals', url: `/patients/${code}/vitals`, body: { ...values }, patientCode: code, label: `Constantes · ${patientName}`,
      optimistic: () => this.addVitalRow(code, { ...this.blankRow(), ...values, bmi: this.bmi(values), unsynced: true }),
      confirmed: (row) => this.addVitalRow(code, row),
      doneMessage: `Constantes enregistrées à ${this.clock()}.`, queuedMessage: 'Constantes enregistrées sur la tablette.',
    });
  }

  saveTransmission(code: string, patientName: string, cible: string, text: string): Promise<boolean> {
    return this.dispatch<Transmission>({
      kind: 'transmission', url: `/patients/${code}/transmissions`, body: { cible, text }, patientCode: code, label: `Transmission · ${patientName}`,
      optimistic: () => this.transmissions.update((l) => [{
        id: -Date.now(), patient: { code, nom_complet: patientName }, when: `${this.frDate()} · ${this.clock()}`, cible, text, by: this.me(), unsynced: true,
      }, ...l]),
      confirmed: (t) => this.transmissions.update((l) => [t, ...l]),
      doneMessage: 'Transmission enregistrée.', queuedMessage: 'Transmission enregistrée sur la tablette.',
    });
  }

  private addVitalRow(code: string, row: VitalRow): void {
    this.histories.update((all) => {
      const h = all[code];
      if (!h) return all;
      const rows = [row, ...h.rows.filter((r) => r.id !== row.id)];
      const live = rows.filter((r) => r.status !== 'superseded').reverse();
      const pick = (f: (r: VitalRow) => number | null) => live.map(f).filter((v): v is number => v !== null);
      return { ...all, [code]: { ...h, rows, series: { systolic: pick((r) => r.systolic), pulse: pick((r) => r.pulse), temperature: pick((r) => r.temperature) } } };
    });
  }

  private blankRow(): VitalRow {
    return {
      id: -Date.now(), date: this.today(), time: this.clock(), systolic: null, diastolic: null, pulse: null, temperature: null, respiratory_rate: null,
      spo2: null, weight_kg: null, height_cm: null, glucose_gl: null, pain: null, bmi: null, by: this.me(), status: 'active', flags: {},
    };
  }

  private bmi(v: VitalsInput): number | null {
    return v.weight_kg && v.height_cm ? Math.round((v.weight_kg / (v.height_cm / 100) ** 2) * 10) / 10 : null;
  }

  // ---- Envoi : en ligne tout de suite, sinon en file sur la tablette ----

  private async dispatch<T>(d: Dispatch<T>): Promise<boolean> {
    const userId = this.auth.user()?.id;
    if (userId === undefined) return false;
    const uuid = crypto.randomUUID();
    const body = { ...d.body, client_uuid: uuid, performed_at: localStamp() };

    const keep = (): boolean => {
      this.queue.enqueue({ uuid, userId, kind: d.kind, url: d.url, body: { ...body, offline: true }, label: d.label, patientCode: d.patientCode, taskId: d.taskId });
      d.optimistic();
      this.toast.success(d.queuedMessage);
      return true;
    };
    if (!this.conn.online()) return keep();

    try {
      d.confirmed(await firstValueFrom(this.api.post<T>(d.url, { ...body, offline: false })));
      this.toast.success(d.doneMessage);
      return true;
    } catch (e) {
      if ((e as HttpErrorResponse).status === 0) {
        this.conn.markUnreachable();
        return keep();
      }
      this.toast.error(errorText(e));
      void this.loadTasks();
      return false;
    }
  }

  // ---- Synchronisation ----

  async sync(): Promise<void> {
    if (this.syncing() || !this.conn.online()) return;
    const items = this.mine();
    if (!items.length) return;

    this.syncing.set(true);
    let sent = 0;
    let conflicts = 0;
    let failures = 0;
    for (const item of items) {
      try {
        await firstValueFrom(this.api.post(item.url, { ...item.body, offline: true }));
        this.queue.remove(item.uuid);
        sent++;
      } catch (e) {
        const err = e as HttpErrorResponse;
        if (err.status === 0) {
          this.conn.markUnreachable();
          break;
        }
        if (err.status === 409 && err.error?.conflict) {
          this.queue.remove(item.uuid); // la saisie est gardée dans le conflit, à arbitrer par le soignant
          conflicts++;
        } else {
          this.queue.fail(item.uuid, errorText(e));
          failures++;
        }
      }
    }
    this.lastSynced.set(sent + conflicts);
    await this.reloadAll();
    this.syncing.set(false);

    const parts = [`Synchronisation terminée : ${sent + conflicts} élément${sent + conflicts > 1 ? 's' : ''} envoyé${sent + conflicts > 1 ? 's' : ''}.`];
    if (conflicts) parts.push(`${conflicts} conflit${conflicts > 1 ? 's' : ''} à vérifier.`);
    if (failures) parts.push(`${failures} saisie${failures > 1 ? 's' : ''} refusée${failures > 1 ? 's' : ''} (voir le journal).`);
    this.toast.success(parts.join(' '));
  }

  private async reloadAll(): Promise<void> {
    await Promise.all([
      this.loadTasks(), this.loadPatients(), this.loadTransmissions(), this.loadConflicts(),
      ...Object.keys(this.histories()).map((code) => this.loadVitals(code)),
    ]);
  }

  async resolve(conflict: SyncConflictView, keep: 'local' | 'server'): Promise<boolean> {
    try {
      await firstValueFrom(this.api.resolveConflict(conflict.id, keep));
      this.conflicts.update((l) => l.filter((c) => c.id !== conflict.id));
      this.toast.success("Version conservée. L'autre reste dans l'historique.");
      await Promise.all([this.loadTasks(), ...Object.keys(this.histories()).map((code) => this.loadVitals(code))]);
      return true;
    } catch (e) {
      this.toast.error(errorText(e));
      return false;
    }
  }

  dismissFailures(): void {
    this.queue.dismissFailed();
  }

  // ---- Utilitaires ----

  private frDate(): string {
    const [y, m, d] = (this.today() || localStamp().slice(0, 10)).split('-');
    return `${d}/${m}/${y}`;
  }

  /** Heure du poste (HH:MM) pour les saisies gardées sur la tablette. */
  clock(): string {
    return localStamp().slice(11, 16);
  }

  /** « Ibrahim Diarra » → « I. Diarra » (même forme que celle écrite par le serveur). */
  me(): string {
    const parts = (this.auth.user()?.name ?? '').split(' ').filter(Boolean);
    return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(' ')}` : (parts[0] ?? '');
  }

  private forget(): void {
    this.rawTasks.set([]);
    this.patients.set([]);
    this.transmissions.set([]);
    this.histories.set({});
    this.conflicts.set([]);
    this.loaded.set(false);
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(CACHE)).forEach((k) => localStorage.removeItem(k));
    } catch {
      // Stockage indisponible : rien à effacer.
    }
  }

  private cacheSet(key: string, value: unknown): void {
    try {
      localStorage.setItem(CACHE + key, JSON.stringify(value));
    } catch {
      // Copie locale facultative.
    }
  }

  private cacheGet<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(CACHE + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}
