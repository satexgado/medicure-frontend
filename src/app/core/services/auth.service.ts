import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Permission } from '../models/auth/permission.enum';
import type { UserPrefs } from '../preferences/preferences.service';

export interface AuthUser {
  id: number;
  name: string;
  login: string;
  fonction: string | null;
  service: string | null;
  roles: string[];
  permissions: string[];
  full_access: boolean;
  must_change_password: boolean;
  mfa_required: boolean;
  /** Le compte a une fiche praticien : « Mes patients » et « Suivi des soins » n'ont de sens que pour lui. */
  is_practitioner?: boolean;
  /** Fiche du personnel active liée au compte : « Mes absences » n'a de sens que pour ces comptes. */
  has_staff_record?: boolean;
  /** Soignant à domicile (case du compte) : « Ma tournée » n'a de sens que pour ces comptes. */
  home_care?: boolean;
  /** Appareil enregistré et reconnu : la session se verrouille (mot de passe seul) au lieu de se fermer. */
  trusted_device?: boolean;
  locked?: boolean;
  idle_minutes?: number;
  /** Codes de secours, montrés une seule fois à la fin de l'enrôlement de la double authentification. */
  recovery_codes?: string[];
  /** « Mon espace » : réglages personnels enregistrés côté serveur (voir `PreferencesService`). */
  preferences?: UserPrefs;
}

/** Réponse de la connexion : une session ouverte, ou l'étape suivante (code de l'application d'authentification, ou enrôlement). */
export type LoginResult = { kind: 'user'; user: AuthUser } | { kind: 'mfa'; step: 'code' | 'setup' };

export interface SavedDevice {
  id: number;
  label: string;
  last_used: string | null;
  expires: string;
  current: boolean;
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart'] as const;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _user = signal<AuthUser | null>(null);
  private readonly _ready = signal(false);
  private idleTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly _locked = signal(false);
  readonly locked = this._locked.asReadonly();
  readonly user = this._user.asReadonly();
  readonly ready = this._ready.asReadonly();
  readonly isAuthenticated = computed(() => this._user() !== null);
  readonly permissions = computed(() => new Set(this._user()?.permissions ?? []));

  get isFullAccess(): boolean {
    return this._user()?.full_access ?? false;
  }

  hasPermission(permission: Permission): boolean {
    return this.isFullAccess || this.permissions().has(permission);
  }

  hasAnyPermission(permissions: Permission[]): boolean {
    return permissions.length === 0 || permissions.some((p) => this.hasPermission(p));
  }

  /** Restaure la session au démarrage (cookie existant) ; une 401 signifie « non connecté ». */
  async bootstrapSession(): Promise<void> {
    if (this._ready()) return;
    try {
      this.setUser(await firstValueFrom(this.http.get<AuthUser>(`${environment.apiUrl}/me`)));
    } catch {
      this.setUser(null);
    } finally {
      this._ready.set(true);
    }
  }

  async login(login: string, password: string, rememberDevice = false): Promise<LoginResult> {
    await firstValueFrom(this.http.get('/sanctum/csrf-cookie'));
    const r = await firstValueFrom(this.http.post<AuthUser | { mfa: 'code' | 'setup' }>(`${environment.apiUrl}/login`, { login, password, remember_device: rememberDevice }));
    if ('mfa' in r) return { kind: 'mfa', step: r.mfa };
    this.setUser(r);
    return { kind: 'user', user: r };
  }

  /** Second facteur : code de l'application d'authentification ou code de secours. */
  async verifyMfa(code: string): Promise<AuthUser> {
    const user = await firstValueFrom(this.http.post<AuthUser>(`${environment.apiUrl}/login/mfa`, { code }));
    this.setUser(user);
    return user;
  }

  /** Enrôlement : secret et adresse à saisir dans l'application d'authentification. */
  mfaSetup(): Promise<{ secret: string; uri: string }> {
    return firstValueFrom(this.http.post<{ secret: string; uri: string }>(`${environment.apiUrl}/login/mfa/setup`, {}));
  }

  async confirmMfa(code: string): Promise<AuthUser> {
    const user = await firstValueFrom(this.http.post<AuthUser>(`${environment.apiUrl}/login/mfa/confirm`, { code }));
    this.setUser(user);
    return user;
  }

  /** Rouvre une session verrouillée par l'inactivité : le mot de passe seul suffit (appareil enregistré). */
  async unlock(password: string): Promise<void> {
    const user = await firstValueFrom(this.http.post<AuthUser>(`${environment.apiUrl}/unlock`, { password }));
    this._locked.set(false);
    this.setUser(user);
  }

  /** Appelé par l'intercepteur sur une réponse 423 (le serveur a verrouillé la session). */
  markLocked(): void {
    if (this._user()) this._locked.set(true);
  }

  async changePassword(current: string, password: string, confirmation: string): Promise<void> {
    await firstValueFrom(this.http.post(`${environment.apiUrl}/password`, { current_password: current, password, password_confirmation: confirmation }));
    const u = this._user();
    if (u) this._user.set({ ...u, must_change_password: false, trusted_device: false });
  }

  devices(): Promise<SavedDevice[]> {
    return firstValueFrom(this.http.get<SavedDevice[]>(`${environment.apiUrl}/devices`));
  }

  revokeDevice(id: number): Promise<SavedDevice[]> {
    return firstValueFrom(this.http.delete<SavedDevice[]>(`${environment.apiUrl}/devices/${id}`));
  }

  async revokeAllDevices(): Promise<void> {
    await firstValueFrom(this.http.delete(`${environment.apiUrl}/devices`));
    const u = this._user();
    if (u) this._user.set({ ...u, trusted_device: false });
  }

  async logout(reason: 'manual' | 'idle' = 'manual'): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/logout`, {}));
    } catch {
      // Session déjà expirée côté serveur : on nettoie quand même.
    }
    this.setUser(null);
    this._locked.set(false);
    await this.router.navigate(['/connexion'], { queryParams: reason === 'idle' ? { expiree: 1 } : {} });
  }

  /** Appelé par l'intercepteur quand le serveur répond 401 : session perdue. */
  handleSessionLost(): void {
    if (this._user()) {
      this.setUser(null);
      void this.router.navigate(['/connexion'], { queryParams: { expiree: 1 } });
    }
  }

  private setUser(user: AuthUser | null): void {
    this._user.set(user);
    this._locked.set(!!user?.locked);
    if (user) this.startIdleWatch();
    else this.stopIdleWatch();
  }

  private readonly resetIdle = (): void => {
    if (this.idleTimer) clearTimeout(this.idleTimer);
    // Appareil enregistré : l'inactivité VERROUILLE (mot de passe seul pour rouvrir) ; sinon elle ferme la session.
    // Durée fixée par le serveur (`idle_minutes`) : sans elle, le serveur reste seul juge.
    const minutes = this._user()?.idle_minutes;
    if (!minutes) return;
    this.idleTimer = setTimeout(() => (this._user()?.trusted_device ? this._locked.set(true) : void this.logout('idle')), minutes * 60 * 1000);
  };

  private startIdleWatch(): void {
    this.stopIdleWatch();
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, this.resetIdle, { passive: true }));
    this.resetIdle();
  }

  private stopIdleWatch(): void {
    ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, this.resetIdle));
    if (this.idleTimer) clearTimeout(this.idleTimer);
    this.idleTimer = null;
  }
}
