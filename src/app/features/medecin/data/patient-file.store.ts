import { Injectable, computed, inject, signal } from '@angular/core';
import { MedicalFile } from './medical.model';
import { MedicalService } from './medical.service';

/** Dossier médical du patient affiché : partagé entre le bandeau patient, le dossier et la consultation (fourni au niveau de la route). */
@Injectable()
export class PatientFileStore {
  private readonly api = inject(MedicalService);

  readonly file = signal<MedicalFile | null>(null);
  readonly error = signal<'notfound' | 'forbidden' | 'failed' | null>(null);
  readonly kind = signal<string | null>(null);
  /** L'écran courant est une consultation : le bandeau propose le bouton « Dossier ». */
  readonly consulting = signal(false);
  /** Tiroir « Dossier » ouvert (sans voile : la consultation reste utilisable). */
  readonly dossierOpen = signal(false);

  readonly allergies = computed(() => this.file()?.allergies.map((a) => a.substance) ?? []);

  load(code: string): void {
    this.api.medicalFile(code, this.kind() ?? undefined).subscribe({
      next: (f) => {
        this.file.set(f);
        this.error.set(null);
      },
      error: (e) => this.error.set(e.status === 404 ? 'notfound' : e.status === 403 ? 'forbidden' : 'failed'),
    });
  }

  /** Recharge le dossier après un changement qui touche la chronologie (clôture de consultation…). */
  reload(): void {
    const code = this.file()?.patient.code;
    if (code) this.load(code);
  }

  filter(kind: string | null): void {
    this.kind.set(kind);
    this.reload();
  }
}
