import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

interface LoginResponse {
  token: string;
  name?: string;
  email?: string;
}

export type AdminRole = 'SUPER_ADMIN' | 'RECEPTIONIST' | string;

export interface CurrentAdmin {
  email: string;
  name: string;
  role: AdminRole;
}

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: 'Amministratore',
  RECEPTIONIST: 'Reception',
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tokenKey = 'auth_token';
  private readonly nameKey = 'auth_name';
  private readonly loginUrl = `${environment.apiUrl}/api/auth/admin/login`;

  private readonly token = signal<string | null>(localStorage.getItem(this.tokenKey));

  /** Utente corrente ricavato dal token (email e ruolo) e dal nome restituito al login. */
  readonly user = computed<CurrentAdmin | null>(() => {
    const payload = decodeJwt(this.token());
    if (!payload) return null;
    return {
      email: String(payload['sub'] ?? ''),
      name: localStorage.getItem(this.nameKey) || String(payload['sub'] ?? ''),
      role: String(payload['adminRole'] ?? ''),
    };
  });

  readonly isSuperAdmin = computed(() => this.user()?.role === 'SUPER_ADMIN');
  readonly roleLabel = computed(() => ROLE_LABELS[this.user()?.role ?? ''] ?? 'Staff');

  login(payload: { email: string; password: string }): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(this.loginUrl, payload).pipe(
      tap((res) => {
        localStorage.setItem(this.tokenKey, res.token);
        if (res.name) localStorage.setItem(this.nameKey, res.name);
        this.token.set(res.token);
      }),
    );
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    localStorage.removeItem(this.nameKey);
    this.token.set(null);
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  isAuthenticated(): boolean {
    const payload = decodeJwt(this.getToken());
    // Token scaduto = non autenticato (evita di entrare e ricevere subito 401 ovunque)
    return !!payload && (typeof payload['exp'] !== 'number' || payload['exp'] * 1000 > Date.now());
  }
}

function decodeJwt(token: string | null): Record<string, unknown> | null {
  if (!token) return null;
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(part))));
  } catch {
    return null;
  }
}
