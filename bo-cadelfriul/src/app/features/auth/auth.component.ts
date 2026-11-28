import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <main class="min-h-screen flex items-center justify-center bg-brand-bg px-4">
      <div class="w-full max-w-sm">
        <div class="text-center mb-8">
          <p class="text-3xl font-heading font-bold text-brand-text">Ca' del Friul</p>
          <p class="text-sm text-brand-muted mt-1">Gestione di camere, negozio e ospiti</p>
        </div>
        <div class="bg-brand-surface p-8 rounded-2xl border border-brand-border shadow-[0_8px_24px_rgba(55,48,42,0.08)]">
          <h1 class="text-xl font-semibold mb-6">Accedi al backoffice</h1>
          <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
            <div class="mb-4">
              <label for="email" class="block text-sm font-medium mb-1.5">Email</label>
              <input id="email" type="email" formControlName="email" autocomplete="username"
                class="w-full px-3 py-2.5 bg-white border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-ring" />
              @if (form.get('email')?.touched && form.get('email')?.invalid) {
                <p class="text-brand-destructive text-xs mt-1">Inserisci la tua email.</p>
              }
            </div>
            <div class="mb-6">
              <label for="password" class="block text-sm font-medium mb-1.5">Password</label>
              <div class="relative">
                <input id="password" [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password"
                  class="w-full px-3 py-2.5 pr-20 bg-white border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-ring" />
                <button type="button" (click)="showPassword.set(!showPassword())"
                  class="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-medium text-brand-gold hover:underline"
                  [attr.aria-pressed]="showPassword()">
                  {{ showPassword() ? 'Nascondi' : 'Mostra' }}
                </button>
              </div>
              @if (form.get('password')?.touched && form.get('password')?.invalid) {
                <p class="text-brand-destructive text-xs mt-1">Inserisci la password.</p>
              }
            </div>
            @if (error()) {
              <p class="mb-4 px-3 py-2 rounded-lg text-sm bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">{{ error() }}</p>
            }
            <button type="submit" [disabled]="loading()"
              class="w-full bg-brand-text text-white py-2.5 rounded-lg font-semibold hover:bg-black transition-colors disabled:opacity-60">
              {{ loading() ? 'Accesso in corso…' : 'Accedi' }}
            </button>
          </form>
        </div>
      </div>
    </main>
  `,
})
export class AuthComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  form: FormGroup = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  readonly error = signal('');
  readonly loading = signal(false);
  readonly showPassword = signal(false);

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');

    this.authService.login(this.form.value).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (err) => {
        this.loading.set(false);
        const msg: string | undefined = err?.error?.message;
        if (err.status === 400 || err.status === 401) {
          this.error.set(msg === 'Invalid email or password' || !msg ? 'Email o password non corretti.' : msg);
        } else if (err.status === 0) {
          this.error.set('Server non raggiungibile. Controlla la connessione e riprova.');
        } else {
          this.error.set('Accesso non riuscito. Riprova tra qualche istante.');
        }
      },
    });
  }
}
