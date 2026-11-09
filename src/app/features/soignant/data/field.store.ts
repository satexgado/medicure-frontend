import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ConnectivityService } from '../../../core/services/connectivity.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { NursingStore } from '../../infirmier/data/nursing.store';
import { OfflineQueueService } from '../../infirmier/data/offline-queue.service';
import { FieldDraft, FieldTour, FieldVisit, emptyDraft } from './field.model';
import { FieldService } from './field.service';

const CACHE = 'medicure.field.tour';

/** « 2026-11-02 09:12:00 » à l'heure du téléphone : l'heure du geste, distincte de l'heure d'enregistrement du serveur. */
function localStamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

interface Dispatch {
  url: string;
  body: Record<string, unknown>;
  label: string;
  patientCode: string;
  /** Effet immédiat sur l'écran quand la saisie est gardée sur le téléphone. */
  optimistic: () => void;
  /** Effet une fois le serveur ayant répondu. */
  confirmed: (result: unknown) => void;
  queuedMessage: string;
  doneMessage: string;
}

/**
 * État de l'application du soignant : tournée (avec copie locale pour travailler sans réseau), visite courante, fiches en cours,
 * saisies envoyées tout de suite ou gardées dans la file du téléphone (la même que celle de l'espace Infirmier, rejouée dans l'ordre).
 */
@Injectable({ providedIn: 'root' })
export class FieldStore {
  private readonly api = inject(FieldService);
  private readonly auth = inject(AuthService);
  private readonly conn = inject(ConnectivityService);
  private readonly queue = inject(OfflineQueueService);
  private readonly toast = inject(ToastService);
  /** Instancié ici pour que son rejeu automatique de la file tourne aussi hors de la coque du personnel. */
  private readonly nursing = inject(NursingStore);

  readonly tour = signal<FieldTour | null>(null);
  readonly loaded = signal(false);
  readonly failed = signal(false);
  readonly downloadedAt = signal<string | null>(this.read<string>(`${CACHE}.at`));
  readonly current = signal<number | null>(null);
  readonly drafts = signal<Record<number, FieldDraft>>({});
  readonly online = this.conn.online;
  readonly syncing = this.nursing.syncing;

  /** Saisies du soignant qui attendent d'être envoyées (visites seulement). */
  readonly pending = computed(() => this.queue.pending().filter((i) => i.userId === this.auth.user()?.id && i.kind === 'visit'));
  readonly failures = computed(() => this.queue.failed().filter((i) => i.userId === this.auth.user()?.id && i.kind === 'visit'));

  readonly visits = computed(() => {
    const waiting = this.pending().map((i) => i.url);
    return (this.tour()?.visits ?? []).map((v) => (waiting.some((u) => u.startsWith(`/field/visits/${v.id}/`)) ? { ...v, unsynced: true } : v));
  });
  readonly cur = computed(() => this.visits().find((v) => v.id === this.current()) ?? null);
  readonly acts = computed(() => this.tour()?.acts ?? []);
  readonly modes = computed(() => this.tour()?.modes ?? []);

  constructor() {
    // Retour du réseau et fin de la synchronisation : la tournée est relue (les montants viennent de la caisse).
    let seen = this.nursing.lastSynced();
    effect(() => {
      const synced = this.nursing.lastSynced();
      untracked(() => {
        if (synced !== seen && this.loaded() && this.conn.online()) void this.load();
        seen = synced;
      });
    });
    // Déconnexion : la copie locale des dossiers (adresses, allergies) ne reste pas sur le téléphone.
    effect(() => {
      if (this.auth.user() === null) untracked(() => this.forget());
    });
  }

  // ---- Tournée ----

  async load(): Promise<void> {
    try {
      const t = await firstValueFrom(this.api.tour());
      this.tour.set(t);
      this.failed.set(false);
      this.write(CACHE, t);
    } catch (e) {
      if ((e as HttpErrorResponse).status === 0) this.conn.markUnreachable();
      const cached = this.read<FieldTour>(CACHE);
      if (cached && !this.tour()) this.tour.set(cached);
      else if (!cached) this.failed.set(true);
    }
    this.loaded.set(true);
    if (this.current() === null) this.current.set(this.visits().find((v) => v.status !== 'Réalisée')?.id ?? null);
  }

  /** « Télécharger la tournée » : relit la tournée et la garde pour travailler sans réseau. */
  async download(): Promise<void> {
    await this.load();
    if (this.failed()) return this.toast.error('Impossible de télécharger la tournée : pas de réseau.');
    const at = localStamp().slice(11, 16);
    this.downloadedAt.set(at);
    this.write(`${CACHE}.at`, at);
    this.toast.success('Tournée disponible hors ligne.');
  }

  select(id: number): void {
    this.current.set(id);
  }

  // ---- Fiche en cours ----

  draft(v: FieldVisit): FieldDraft {
    return this.drafts()[v.id] ?? emptyDraft(v.suggested_acts);
  }

  patchDraft(v: FieldVisit, patch: Partial<FieldDraft>): void {
    this.drafts.update((d) => ({ ...d, [v.id]: { ...this.draft(v), ...patch } }));
  }

  // ---- Actions sur le terrain ----

  depart(v: FieldVisit): Promise<boolean> {
    return this.dispatch({
      url: `/field/visits/${v.id}/depart`, body: {}, label: `Départ · ${v.patient.name}`, patientCode: v.patient.code,
      optimistic: () => this.patch(v.id, { status: 'En route' }), confirmed: (r) => this.replace(r as FieldVisit),
      queuedMessage: 'Départ noté sur le téléphone.', doneMessage: 'En route.',
    });
  }

  arrive(v: FieldVisit): Promise<boolean> {
    return this.dispatch({
      url: `/field/visits/${v.id}/arrive`, body: {}, label: `Arrivée · ${v.patient.name}`, patientCode: v.patient.code,
      optimistic: () => this.patch(v.id, { status: 'Sur place' }), confirmed: (r) => this.replace(r as FieldVisit),
      queuedMessage: 'Arrivée notée sur le téléphone.', doneMessage: 'Arrivée enregistrée.',
    });
  }

  finish(v: FieldVisit): Promise<boolean> {
    const d = this.draft(v);
    const gross = d.acts.reduce((sum, code) => sum + (this.acts().find((a) => a.code === code)?.price ?? 0), 0) + (v.fee ?? 0);
    return this.dispatch({
      url: `/field/visits/${v.id}/finish`, patientCode: v.patient.code, label: `Fiche de visite · ${v.patient.name}`,
      body: { acts: d.acts, vitals: d.vitals, observations: d.observations, prescription: d.prescription, signature: d.signature, photo: d.photo },
      // Hors ligne, la couverture n'est pas connue : le total affiché est le montant brut, la caisse calcule la part du patient à l'envoi.
      optimistic: () => this.patch(v.id, { status: 'Réalisée', report_done: true, estimate: gross }),
      confirmed: (r) => this.replace(r as FieldVisit),
      queuedMessage: 'Fiche enregistrée sur le téléphone.', doneMessage: 'Fiche envoyée au dossier.',
    }).then((ok) => {
      if (ok) this.drafts.update(({ [v.id]: _done, ...rest }) => rest);
      return ok;
    });
  }

  pay(v: FieldVisit, mode: string, kind: 'cash' | 'mobile', cashReceived: number, phone: string): Promise<boolean> {
    return this.dispatch({
      url: `/field/visits/${v.id}/pay`, patientCode: v.patient.code, label: `Encaissement · ${v.patient.name}`,
      body: { mode, cash_received: kind === 'cash' ? cashReceived : undefined, phone: kind === 'mobile' ? phone : undefined },
      optimistic: () => this.patch(v.id, { payment: { status: kind === 'cash' ? 'Validée' : 'En attente', mode, amount: v.quote?.due ?? v.estimate ?? 0 } }),
      confirmed: (r) => this.replace((r as { visit: FieldVisit }).visit),
      queuedMessage: kind === 'cash' ? 'Encaissement noté sur le téléphone.' : 'Demande de paiement enregistrée : confirmation au retour du réseau.',
      doneMessage: kind === 'cash' ? 'Paiement enregistré.' : 'Demande de paiement envoyée. La caisse confirme à réception.',
    });
  }

  dismissFailures(): void {
    this.queue.dismissFailed();
  }

  // ---- Envoi : en ligne tout de suite, sinon dans la file du téléphone ----

  private async dispatch(d: Dispatch): Promise<boolean> {
    const userId = this.auth.user()?.id;
    if (userId === undefined) return false;
    const uuid = crypto.randomUUID();
    const body = { ...d.body, client_uuid: uuid, performed_at: localStamp() };

    const keep = (): boolean => {
      this.queue.enqueue({ uuid, userId, kind: 'visit', url: d.url, body: { ...body, offline: true }, label: d.label, patientCode: d.patientCode });
      d.optimistic();
      this.toast.success(d.queuedMessage);
      return true;
    };
    if (!this.conn.online()) return keep();

    try {
      d.confirmed(await firstValueFrom(this.api.post<unknown>(d.url, { ...body, offline: false })));
      this.toast.success(d.doneMessage);
      return true;
    } catch (e) {
      if ((e as HttpErrorResponse).status === 0) {
        this.conn.markUnreachable();
        return keep();
      }
      this.toast.error(errorText(e));
      return false;
    }
  }

  private patch(id: number, patch: Partial<FieldVisit>): void {
    this.tour.update((t) => (t ? { ...t, visits: t.visits.map((v) => (v.id === id ? { ...v, ...patch } : v)) } : t));
  }

  /** Remplace une visite par la version du serveur (le rang `n` et l'estimation locale sont conservés). */
  private replace(v: FieldVisit): void {
    this.tour.update((t) => (t ? { ...t, visits: t.visits.map((x) => (x.id === v.id ? { ...v, n: x.n, estimate: undefined } : x)) } : t));
    this.write(CACHE, this.tour());
  }

  // ---- Copie locale ----

  private forget(): void {
    this.tour.set(null);
    this.loaded.set(false);
    this.current.set(null);
    this.drafts.set({});
    this.downloadedAt.set(null);
    try {
      localStorage.removeItem(CACHE);
      localStorage.removeItem(`${CACHE}.at`);
    } catch {
      // Stockage indisponible : rien à effacer.
    }
  }

  private write(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Copie locale facultative.
    }
  }

  private read<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }
}
