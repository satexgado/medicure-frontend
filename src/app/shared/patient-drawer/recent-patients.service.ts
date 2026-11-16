import { Injectable, signal } from '@angular/core';

export interface RecentPatient {
  code: string;
  name: string;
}

const MAX = 6;

/**
 * Patients ouverts pendant cette session (fiche rapide), du plus récent au plus ancien : ils attendent dans la recherche universelle
 * (Ctrl K) avant même la première lettre. Mémoire de l'onglet seulement (jamais le stockage du navigateur : un poste partagé ne doit rien
 * garder d'une personne à l'autre) ; la coque la vide au verrouillage et à la déconnexion.
 */
@Injectable({ providedIn: 'root' })
export class RecentPatientsService {
  readonly list = signal<RecentPatient[]>([]);

  remember(code: string, name: string): void {
    if (!code || !name) return;
    this.list.update((l) => [{ code, name }, ...l.filter((p) => p.code !== code)].slice(0, MAX));
  }

  clear(): void {
    this.list.set([]);
  }
}
