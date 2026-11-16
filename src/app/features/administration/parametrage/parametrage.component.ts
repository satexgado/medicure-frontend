import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { TabsScrollDirective } from '../../../shared/ui/tabs-scroll/tabs-scroll.directive';
import { PractitionerHour, RuleRow, SettingsData } from '../data/admin.model';
import { AdminService } from '../data/admin.service';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { DisplayKeysComponent } from '../ecrans/display-keys.component';

type Tab = 'docs' | 'tarifs' | 'conv' | 'zones' | 'notif' | 'regles' | 'ecrans';
const TABS: { key: Tab; label: string }[] = [
  { key: 'docs', label: 'Médecins et horaires' }, { key: 'tarifs', label: 'Tarifs' }, { key: 'conv', label: 'Conventions et mutuelles' },
  { key: 'zones', label: 'Zones de visite' }, { key: 'notif', label: 'Modèles de notifications' }, { key: 'regles', label: 'Règles' }, { key: 'ecrans', label: 'Écrans d’affichage' },
];

/** Paramétrage : créneau par médecin, tarifs, conventions, modèles de notification. Chaque champ s'enregistre à la validation et est tracé. */
@Component({
  selector: 'app-admin-parametrage',
  imports: [IconComponent, TabsScrollDirective, DisplayKeysComponent],
  templateUrl: './parametrage.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParametrageComponent {
  private readonly api = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly tabs = TABS;
  protected readonly weekdays: [number, string][] = [[1, 'Lundi'], [2, 'Mardi'], [3, 'Mercredi'], [4, 'Jeudi'], [5, 'Vendredi'], [6, 'Samedi'], [7, 'Dimanche']];
  protected readonly editing = signal<number | null>(null);
  protected readonly rules = signal<RuleRow[]>([]);
  protected readonly ruleGroups = computed(() => [...new Set(this.rules().map((r) => r.group))]);
  protected readonly draft = signal<Record<number, { on: boolean; start: string; end: string }>>({});
  protected readonly tab = signal<Tab>('docs');
  protected readonly data = signal<SettingsData | null>(null);
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permission.AdministrationModifier));
  protected readonly categories = computed(() => [...new Set((this.data()?.tariffs ?? []).map((t) => t.category))]);

  constructor() {
    this.load();
    this.api.rules().subscribe({ next: (r) => this.rules.set(r), error: () => undefined });
  }

  private load(): void {
    this.api.settings().subscribe({ next: (d) => this.data.set(d), error: (e) => this.toast.error(errorText(e)) });
  }

  protected ruleValue(r: RuleRow, index = 0): string {
    const v = Array.isArray(r.value) ? r.value[index] : r.value;

    return v === null || v === undefined ? '' : String(v);
  }

  /** Enregistre une règle à la validation du champ ; une valeur refusée par le serveur revient à la valeur enregistrée. */
  protected saveRule(r: RuleRow, event: Event): void {
    const inputs = Array.from(((event.target as HTMLElement).closest('.adm-rule__in') as HTMLElement).querySelectorAll('input'));
    const [first, second] = inputs;
    const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
    const value = r.type === 'int' ? Number(first.value) : [num(first.value), num(second?.value ?? '')];
    this.api.setRule(r.key, value as number | (number | null)[]).subscribe({
      next: (rows) => {
        this.rules.set(rows);
        this.toast.success('Règle enregistrée (tracée). Elle s\'applique tout de suite.');
      },
      error: (e) => {
        first.value = this.ruleValue(r, 0);
        if (second) second.value = this.ruleValue(r, 1);
        this.toast.error(errorText(e));
      },
    });
  }

  protected resetRule(r: RuleRow): void {
    this.api.resetRule(r.key).subscribe({ next: (rows) => { this.rules.set(rows); this.toast.success('Valeur de départ rétablie.'); }, error: (e) => this.toast.error(errorText(e)) });
  }

  protected hoursText(own: PractitionerHour[], common: string): string {
    if (!own.length) return common;
    const names = Object.fromEntries(this.weekdays);

    return own.map((h) => `${names[h.weekday].slice(0, 3)} ${h.start}–${h.end}`).join(' · ');
  }

  protected editHours(id: number, own: PractitionerHour[]): void {
    const draft: Record<number, { on: boolean; start: string; end: string }> = {};
    for (const [day] of this.weekdays) {
      const h = own.find((x) => x.weekday === day);
      draft[day] = { on: !!h, start: h?.start ?? '08:00', end: h?.end ?? '13:00' };
    }
    this.draft.set(draft);
    this.editing.set(id);
  }

  protected patchDay(day: number, change: Partial<{ on: boolean; start: string; end: string }>): void {
    this.draft.update((d) => ({ ...d, [day]: { ...d[day], ...change } }));
  }

  protected resetHours(id: number): void {
    this.sendHours(id, []);
  }

  protected saveHours(id: number): void {
    const hours = this.weekdays.filter(([day]) => this.draft()[day]?.on).map(([day]) => ({ weekday: day, start: this.draft()[day].start, end: this.draft()[day].end }));
    if (!hours.length) {
      this.toast.error('Cochez au moins un jour, ou rétablissez les horaires communs.');
      return;
    }
    this.sendHours(id, hours);
  }

  private sendHours(id: number, hours: PractitionerHour[]): void {
    this.api.setHours(id, hours).subscribe({
      next: (r) => {
        this.data.update((d) => d && { ...d, practitioners: d.practitioners.map((p) => (p.id === id ? { ...p, hours: r.hours } : p)) });
        this.editing.set(null);
        this.toast.success(r.appointments_outside ? `Horaires enregistrés. ${r.appointments_outside} rendez-vous à venir tombent hors de ces horaires : le secrétariat doit les déplacer.` : 'Horaires enregistrés (tracés).');
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected setSlot(id: number, minutes: number): void {
    this.api.setSlot(id, minutes).subscribe({
      next: (r) => {
        this.data.update((d) => d && { ...d, practitioners: d.practitioners.map((p) => (p.id === id ? { ...p, slot_minutes: r.slot_minutes } : p)) });
        this.toast.success(`Créneau réglé à ${r.slot_minutes} min.`);
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }

  protected setTariff(id: number, raw: string, input: HTMLInputElement): void {
    const price = parseInt(raw.replace(/\D/g, ''), 10);
    const current = this.data()?.tariffs.find((t) => t.id === id);
    if (Number.isNaN(price) || !current || price === current.price) {
      input.value = String(current?.price ?? '');
      return;
    }
    this.api.setTariff(id, price).subscribe({
      next: (r) => {
        this.data.update((d) => d && { ...d, tariffs: d.tariffs.map((t) => (t.id === id ? { ...t, price: r.price } : t)) });
        this.toast.success('Tarif enregistré (tracé). Les factures déjà émises ne changent pas.');
      },
      error: (e) => {
        input.value = String(current.price);
        this.toast.error(errorText(e));
      },
    });
  }

  protected setTemplate(key: string, body: string, area: HTMLTextAreaElement): void {
    const current = this.data()?.templates.find((t) => t.key === key);
    if (!current || body.trim() === current.body) return;
    this.api.setTemplate(key, body.trim()).subscribe({
      next: (r) => {
        this.data.update((d) => d && { ...d, templates: d.templates.map((t) => (t.key === key ? { ...t, body: r.body } : t)) });
        this.toast.success('Modèle enregistré (tracé).');
      },
      error: (e) => {
        area.value = current.body;
        this.toast.error(errorText(e));
      },
    });
  }
}
