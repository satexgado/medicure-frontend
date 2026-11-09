import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';
import { FieldDraft } from '../data/field.model';
import { FieldStore } from '../data/field.store';
import { downscale } from '../data/image.util';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

const VITALS: { key: keyof FieldDraft['vitals']; label: string }[] = [
  { key: 'ta', label: 'TA (cmHg)' },
  { key: 'fc', label: 'Pouls' },
  { key: 't', label: 'Temp. °C' },
  { key: 'spo', label: 'SpO2 %' },
];

/** Fiche de visite : constantes, soins réalisés, observations, photo, ordonnance, signature du patient. Peu de saisie, gros boutons. */
@Component({
  selector: 'app-fiche',
  imports: [IconComponent, RouterLink],
  templateUrl: './fiche.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FicheComponent {
  protected readonly store = inject(FieldStore);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  protected readonly vitals = VITALS;
  protected readonly cur = this.store.cur;
  protected readonly draft = computed(() => {
    const v = this.cur();
    return v ? this.store.draft(v) : null;
  });
  protected readonly canFinish = computed(() => !!this.draft()?.acts.length && !!this.draft()?.signature);
  protected readonly ordonnance = signal(false);
  protected readonly busy = signal(false);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('pad');
  private drawing = false;

  constructor() {
    // Retour sur l'écran : la signature déjà tracée est redessinée.
    effect(() => {
      const c = this.canvas()?.nativeElement;
      const sig = this.draft()?.signature;
      if (!c || !sig) return;
      const img = new Image();
      img.onload = () => c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      img.src = sig;
    });
  }

  protected setVital(key: keyof FieldDraft['vitals'], value: string): void {
    const v = this.cur();
    if (v) this.store.patchDraft(v, { vitals: { ...this.store.draft(v).vitals, [key]: value } });
  }

  protected toggleAct(code: string): void {
    const v = this.cur();
    if (!v) return;
    const acts = this.store.draft(v).acts;
    this.store.patchDraft(v, { acts: acts.includes(code) ? acts.filter((c) => c !== code) : [...acts, code] });
  }

  protected set(field: 'observations' | 'prescription', value: string): void {
    const v = this.cur();
    if (v) this.store.patchDraft(v, { [field]: value });
  }

  protected async photo(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    const v = this.cur();
    if (!file || !v) return;
    try {
      this.store.patchDraft(v, { photo: await downscale(file) });
      this.toast.success('Photo enregistrée dans la fiche.');
    } catch {
      this.toast.error("Cette photo n'a pas pu être lue.");
    }
    input.value = '';
  }

  // ---- Signature au doigt ----

  protected down(e: PointerEvent): void {
    const c = this.canvas()?.nativeElement;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    c.setPointerCapture(e.pointerId);
    this.drawing = true;
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#111614';
    const [x, y] = this.pos(c, e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  protected move(e: PointerEvent): void {
    const c = this.canvas()?.nativeElement;
    if (!this.drawing || !c) return;
    const [x, y] = this.pos(c, e);
    const ctx = c.getContext('2d');
    ctx?.lineTo(x, y);
    ctx?.stroke();
  }

  protected up(): void {
    const c = this.canvas()?.nativeElement;
    const v = this.cur();
    if (!this.drawing || !c || !v) return;
    this.drawing = false;
    this.store.patchDraft(v, { signature: c.toDataURL('image/png') });
  }

  protected clear(): void {
    const c = this.canvas()?.nativeElement;
    const v = this.cur();
    c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    if (v) this.store.patchDraft(v, { signature: null });
  }

  private pos(c: HTMLCanvasElement, e: PointerEvent): [number, number] {
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) * c.width) / r.width, ((e.clientY - r.top) * c.height) / r.height];
  }

  protected async finish(): Promise<void> {
    const v = this.cur();
    if (!v || this.busy()) return;
    if (!this.canFinish()) return this.toast.error('Cochez au moins un soin et faites signer le patient.');
    this.busy.set(true);
    const ok = await this.store.finish(v);
    this.busy.set(false);
    if (ok) void this.router.navigate(['/soignant/encaisser']);
  }
}
