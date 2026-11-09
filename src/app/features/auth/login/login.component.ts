import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { QrCodeComponent } from '../../../shared/ui/qr-code/qr-code.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { ThemeService } from '../../../core/theme/theme.service';

type Step = 'credentials' | 'code' | 'setup' | 'recovery';

/** Connexion du personnel : mot de passe, puis (profils sensibles) code de l'application d'authentification, sauf appareil enregistré. */
@Component({
  selector: 'app-login',
  imports: [IconComponent, ReactiveFormsModule, QrCodeComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    login: ['', Validators.required],
    password: ['', Validators.required],
    remember: [false],
    code: [''],
  });
  protected readonly theme = inject(ThemeService);
  protected readonly passwordVisible = signal(false);
  protected readonly step = signal<Step>('credentials');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly secret = signal<{ secret: string; uri: string } | null>(null);
  protected readonly recovery = signal<string[]>([]);
  protected readonly expired = this.route.snapshot.queryParamMap.has('expiree');

  protected async submit(): Promise<void> {
    if (this.busy()) return;
    const { login, password, remember, code } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    try {
      switch (this.step()) {
        case 'credentials': {
          if (!login.trim() || !password) return;
          const r = await this.auth.login(login.trim(), password, remember);
          if (r.kind === 'user') {
            await this.router.navigateByUrl('/');
          } else if (r.step === 'setup') {
            this.secret.set(await this.auth.mfaSetup());
            this.step.set('setup');
          } else {
            this.step.set('code');
          }
          break;
        }
        case 'code':
          await this.auth.verifyMfa(code);
          await this.router.navigateByUrl('/');
          break;
        case 'setup': {
          const user = await this.auth.confirmMfa(code);
          this.recovery.set(user.recovery_codes ?? []);
          this.step.set('recovery');
          break;
        }
      }
    } catch (e) {
      this.error.set(this.messageFor(e));
      // Un code refusé trop de fois ou une connexion expirée oblige à repartir du mot de passe.
      if (this.step() === 'code' && /Recommencez|expir/i.test(this.error() ?? '')) this.back();
    } finally {
      this.busy.set(false);
    }
  }

  protected async finish(): Promise<void> {
    await this.router.navigateByUrl('/');
  }

  protected back(): void {
    this.step.set('credentials');
    this.form.patchValue({ code: '' });
    this.secret.set(null);
  }

  private messageFor(e: unknown): string {
    if (e instanceof HttpErrorResponse) {
      if (e.status === 429) return 'Trop de tentatives. Patientez une minute avant de réessayer.';
      if (e.status === 422) return e.error?.errors?.code?.[0] ?? e.error?.errors?.login?.[0] ?? 'Identifiant ou mot de passe incorrect.';
    }
    return 'Connexion impossible pour le moment. Réessayez.';
  }
}
