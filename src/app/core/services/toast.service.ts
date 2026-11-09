import { Injectable, signal } from '@angular/core';

export interface ToastAction {
  label: string;
  run: () => void;
}

export interface Toast {
  message: string;
  kind: 'success' | 'error';
  action?: ToastAction;
}

/** Retour d'action bref (toast sombre en bas de l'écran, 4,5 s ; 5 s avec une action). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private timer: ReturnType<typeof setTimeout> | null = null;
  readonly current = signal<Toast | null>(null);

  success(message: string, action?: ToastAction): void {
    this.show({ message, kind: 'success', action });
  }

  error(message: string): void {
    this.show({ message, kind: 'error' });
  }

  dismiss(): void {
    if (this.timer) clearTimeout(this.timer);
    this.current.set(null);
  }

  private show(toast: Toast): void {
    if (this.timer) clearTimeout(this.timer);
    this.current.set(toast);
    this.timer = setTimeout(() => this.current.set(null), toast.action ? 5000 : 4500);
  }
}
