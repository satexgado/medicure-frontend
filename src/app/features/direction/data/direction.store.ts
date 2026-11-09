import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { ToastService } from '../../../core/services/toast.service';
import { errorText } from '../../../core/utils/http-error.util';
import { DirectionDashboard, Period } from './direction.model';

/** État partagé des deux tableaux de direction (période, service, données) et des exports. Fourni par le cadre `direction`. */
@Injectable()
export class DirectionStore {
  private readonly http = inject(HttpClient);
  private readonly toast = inject(ToastService);
  private readonly api = `${environment.apiUrl}/direction`;

  readonly period = signal<Period>('jour');
  readonly service = signal('all');
  readonly data = signal<DirectionDashboard | null>(null);
  readonly failed = signal(false);
  readonly periodLabel = computed(() => {
    const d = this.data();
    if (!d) return '';
    const fmt = (s: string) => new Date(`${s}T00:00:00`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    return d.period === 'jour' ? fmt(d.to) : `du ${fmt(d.from)} au ${fmt(d.to)}`;
  });

  private params(): HttpParams {
    return new HttpParams().set('period', this.period()).set('service', this.service());
  }

  load(): void {
    this.http.get<DirectionDashboard>(`${this.api}/dashboard`, { params: this.params() }).subscribe({
      next: (d) => {
        this.data.set(d);
        this.failed.set(false);
      },
      error: () => this.failed.set(true),
    });
  }

  setPeriod(p: Period): void {
    this.period.set(p);
    this.load();
  }

  setService(s: string): void {
    this.service.set(s);
    this.load();
  }

  /** Exporte exactement ce qui est affiché (mêmes filtres). */
  export(format: 'pdf' | 'csv'): void {
    this.http.get(`${this.api}/export/${format}`, { params: this.params(), responseType: 'blob' }).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `direction-${this.period()}.${format}`;
        a.click();
        URL.revokeObjectURL(url);
        this.toast.success(format === 'pdf' ? 'Export PDF du tableau de bord téléchargé.' : 'Export Excel (CSV) des indicateurs téléchargé.');
      },
      error: (e) => this.toast.error(errorText(e)),
    });
  }
}
