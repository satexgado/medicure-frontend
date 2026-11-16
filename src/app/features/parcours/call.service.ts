import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ToastService } from '../../core/services/toast.service';
import { errorText } from '../../core/utils/http-error.util';
import { FlowChip } from './flow.model';
import { FlowStore } from './flow.store';

/**
 * « Appel en salle » côté personnel : donner un numéro du jour, appeler un numéro vers une étape.
 * Le serveur décide de tout (droit d'agir à l'étape, patient présent, numéro existant) ; ici on envoie, on dit le résultat, on relit le parcours.
 */
@Injectable({ providedIn: 'root' })
export class CallService {
  private readonly http = inject(HttpClient);
  private readonly store = inject(FlowStore);
  private readonly toast = inject(ToastService);

  /** Appelle le numéro du patient vers l'étape : l'écran de la salle d'attente l'affiche (numéro et destination, jamais un nom). */
  async call(station: string, chip: Pick<FlowChip, 'patient_code'>): Promise<boolean> {
    if (!chip.patient_code) return false;
    try {
      const r = await firstValueFrom(this.http.post<{ number: string; destination: string }>(`${environment.apiUrl}/flow/calls`, { station, patient: chip.patient_code }));
      this.toast.success(`Numéro ${r.number} annoncé : ${r.destination}.`);
      this.store.load();
      return true;
    } catch (e) {
      this.toast.error(errorText(e, 'Appel impossible.'));
      return false;
    }
  }

  /** Numéro du jour d'un patient qui n'en a pas (venu sans rendez-vous) ; le redemander rend le même. */
  async ticket(code: string): Promise<string | null> {
    try {
      const r = await firstValueFrom(this.http.post<{ number: string }>(`${environment.apiUrl}/patients/${code}/ticket`, {}));
      this.store.load();
      return r.number;
    } catch (e) {
      this.toast.error(errorText(e, 'Numéro non attribué.'));
      return null;
    }
  }
}
