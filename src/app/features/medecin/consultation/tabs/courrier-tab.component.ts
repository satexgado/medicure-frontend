import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ChoicesService } from '../../../../core/services/choices.service';
import { ConsultationStore } from '../consultation.store';

type DocType = string;

/** Onglet « Courrier » : un document par type (courrier, compte rendu, certificat), enregistré à la sortie du champ. */
@Component({
  selector: 'app-courrier-tab',
  templateUrl: './courrier-tab.component.html',
  styleUrl: './courrier-tab.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CourrierTabComponent {
  protected readonly store = inject(ConsultationStore);

  private readonly choices = inject(ChoicesService);
  protected readonly types = computed(() => this.choices.medical().document_types);
  protected readonly type = signal<DocType>('Courrier');
  protected readonly recipient = signal('');
  protected readonly body = signal('');

  private readonly saved = computed(() => this.store.data()?.documents[this.type()]);
  private dirty = false;

  constructor() {
    // Au changement de type (ou à l'arrivée des données), on affiche le document enregistré ou un modèle à compléter.
    effect(() => {
      const doc = this.saved();
      const type = this.type();
      untracked(() => {
        this.dirty = false;
        this.recipient.set(doc?.recipient ?? '');
        this.body.set(doc?.body ?? this.template(type));
      });
    });
  }

  protected edit(field: 'recipient' | 'body', value: string): void {
    (field === 'recipient' ? this.recipient : this.body).set(value);
    this.dirty = true;
  }

  /** N'enregistre que ce que le médecin a réellement modifié : un modèle laissé intact n'est jamais enregistré. */
  protected save(): void {
    if (this.store.readOnly() || !this.dirty) return;
    this.dirty = false;
    this.store.saveDocument(this.type(), this.recipient(), this.body());
  }

  /** Modèle de départ : identité, motif et diagnostic de la consultation, à relire et compléter par le médecin. */
  private template(type: DocType): string {
    const c = this.store.data();
    if (!c) return '';
    const dx = c.diagnosis ? ` Diagnostic retenu : ${c.diagnosis.code} ${c.diagnosis.label}.` : '';
    const reason = c.motif ? ` pour ${c.motif.toLowerCase()}` : '';
    switch (type) {
      case 'Certificat':
        return `Je soussigné(e), ${c.practitioner.short_name}, certifie avoir examiné ${c.patient.nom_complet} ce jour.\n\nCe certificat est établi à la demande de l'intéressé(e) pour servir et valoir ce que de droit.\n\n${c.practitioner.short_name}`;
      case 'Compte rendu':
        return `Compte rendu de la consultation de ce jour — ${c.patient.nom_complet}.\n\nMotif : ${c.motif ?? '—'}.${dx}\n\nConclusion : ${c.conclusion ?? '—'}\n\n${c.practitioner.short_name}`;
      default:
        return `Cher confrère,\n\nJe vous adresse ${c.patient.nom_complet}, vu(e) ce jour${reason}.${dx}\n\nBien confraternellement,\n${c.practitioner.short_name}`;
    }
  }
}
