import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Permission } from '../../../../core/models/auth/permission.enum';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';
import { openBlob } from '../../../../core/utils/download.util';
import { MedicalService } from '../../data/medical.service';
import { PatientFileStore } from '../../data/patient-file.store';
import { ConsultationStore } from '../consultation.store';
import { fcfa } from './lab-tab.component';
import { ConfirmModalComponent } from '../../../../shared/ui/confirm-modal/confirm-modal.component';
import { IconComponent } from '../../../../shared/ui/icon/icon.component';

interface RecapLine {
  icon: string;
  text: string;
  tone: 'ok' | 'warn';
}

/** Onglet « Clôture » : actes envoyés en facturation, récapitulatif (jamais bloquant), impression, clôture. */
@Component({
  imports: [IconComponent, ConfirmModalComponent],
  selector: 'app-close-tab',
  templateUrl: './close-tab.component.html',
  styleUrl: './close-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CloseTabComponent {
  protected readonly store = inject(ConsultationStore);
  private readonly api = inject(MedicalService);
  private readonly file = inject(PatientFileStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  protected readonly fcfa = fcfa;
  protected readonly c = this.store.data;
  protected readonly canClose = computed(() => !this.store.readOnly() && this.auth.hasPermission(Permission.DossierMedicalValider));

  protected readonly recap = computed<RecapLine[]>(() => {
    const r = this.c()?.recap;
    if (!r) return [];
    const lines: RecapLine[] = [
      { icon: r.diagnosis ? 'check_circle' : 'radio_button_unchecked', text: r.diagnosis ? `Diagnostic : ${r.diagnosis}` : 'Diagnostic non renseigné', tone: r.diagnosis ? 'ok' : 'warn' },
      {
        icon: r.prescription_validated ? 'check_circle' : 'radio_button_unchecked',
        text: `Ordonnance : ${r.prescription_count} médicament(s)${r.prescription_validated ? ', validée' : ', à valider'}`,
        tone: r.prescription_validated ? 'ok' : 'warn',
      },
    ];
    if (r.pending_allergy_alerts) {
      lines.push({ icon: 'warning', text: `${r.pending_allergy_alerts} alerte allergie non traitée (non bloquant)`, tone: 'warn' });
    }
    lines.push({ icon: 'check_circle', text: `${r.lab_count} analyse(s) demandée(s)${r.lab_urgent ? ' en urgence' : ''}`, tone: 'ok' });
    if (r.img_count) lines.push({ icon: 'check_circle', text: `${r.img_count} examen(s) d'imagerie demandé(s) (facturés à leur réalisation)`, tone: 'ok' });
    lines.push({ icon: 'check_circle', text: `${r.care_items} consigne(s) envoyée(s) aux infirmiers`, tone: 'ok' });

    return lines;
  });

  protected print(): void {
    const id = this.c()?.id;
    if (!id) return;
    this.api.prescriptionPdf(id).subscribe({ next: openBlob, error: () => this.toast.error("L'ordonnance n'a pas pu être générée.") });
  }

  /** Le bouton ouvre d'abord la confirmation : la clôture est définitive. */
  protected ask(): void {
    this.store.confirmClose.set(true);
  }

  protected goToPrescription(): void {
    this.store.confirmClose.set(false);
    this.store.setTab('ordo');
  }

  protected close(): void {
    this.store.confirmClose.set(false);
    this.store.close(() => {
      this.file.reload(); // la chronologie du dossier porte maintenant cette consultation
      void this.router.navigate(['/medecin/journee']);
    });
  }
}
