import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs';
import { Permission } from '../../../core/models/auth/permission.enum';
import { AuthService } from '../../../core/services/auth.service';
import { formatDate } from '../../../core/utils/date.util';
import { Patient } from '../data/patient.model';
import { PatientsService } from '../data/patients.service';
import { sexLabel } from '../data/sexe.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const PAGE_SIZE = 25;

/** Écran « Rechercher un patient » : saisie instantanée (nom, téléphone, identifiant), défilement infini. */
@Component({
  selector: 'app-patient-search',
  imports: [IconComponent, RouterLink],
  templateUrl: './patient-search.component.html',
  styleUrl: './patient-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientSearchComponent {
  private readonly patients = inject(PatientsService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly auth = inject(AuthService);

  protected readonly Permission = Permission;
  protected readonly formatDate = formatDate;
  protected readonly sexLabel = sexLabel;

  protected readonly q = signal('');
  protected readonly results = signal<Patient[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly loading = signal(false);
  protected readonly failed = signal(false);

  private page = 1;
  private lastPage = 1;
  private readonly query$ = new Subject<string>();
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');
  private observer: IntersectionObserver | null = null;

  constructor() {
    this.query$
      .pipe(
        debounceTime(200),
        distinctUntilChanged(),
        tap(() => this.reset()),
        switchMap((q) => this.patients.search(q, 1, PAGE_SIZE)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({ next: (r) => this.applyPage(r.data, r.meta.current_page, r.meta.last_page, r.meta.total, true), error: () => this.onError() });

    // « Voir tous les patients correspondants » (recherche universelle) arrive avec la saisie déjà faite.
    const asked = inject(ActivatedRoute).snapshot.queryParamMap.get('q')?.trim() ?? '';
    this.q.set(asked);
    this.query$.next(asked);

    effect(() => {
      const el = this.sentinel()?.nativeElement;
      this.observer?.disconnect();
      if (!el) return;
      this.observer = new IntersectionObserver((entries) => entries[0].isIntersecting && this.loadMore());
      this.observer.observe(el);
    });
    this.destroyRef.onDestroy(() => this.observer?.disconnect());
  }

  protected onInput(value: string): void {
    this.q.set(value);
    this.query$.next(value);
  }

  protected clear(): void {
    this.onInput('');
  }

  protected open(p: Patient): void {
    void this.router.navigate(['/patients', p.code]);
  }

  protected resultLabel(): string {
    const total = this.total();
    if (!this.q().trim()) return 'Patients récents · tapez pour filtrer instantanément';
    if (total === null) return 'Recherche…';
    return `${total} patient${total > 1 ? 's' : ''} trouvé${total > 1 ? 's' : ''}`;
  }

  protected createQuery(): { nom?: string } {
    const q = this.q().trim();
    return q ? { nom: q } : {};
  }

  private reset(): void {
    this.page = 1;
    this.lastPage = 1;
    this.loading.set(true);
    this.failed.set(false);
  }

  private loadMore(): void {
    if (this.loading() || this.page >= this.lastPage) return;
    this.loading.set(true);
    this.patients.search(this.q(), this.page + 1, PAGE_SIZE).subscribe({
      next: (r) => this.applyPage(r.data, r.meta.current_page, r.meta.last_page, r.meta.total, false),
      error: () => this.onError(),
    });
  }

  private applyPage(data: Patient[], page: number, lastPage: number, total: number, replace: boolean): void {
    this.page = page;
    this.lastPage = lastPage;
    this.results.update((current) => (replace ? data : [...current, ...data]));
    this.total.set(total);
    this.loading.set(false);
  }

  private onError(): void {
    this.loading.set(false);
    this.failed.set(true);
  }
}
