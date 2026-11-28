import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { GlobalToastComponent } from '../shared/components/global-toast/global-toast.component';
import { GlobalConfirmComponent } from '../shared/components/global-confirm/global-confirm.component';
import { IconComponent, IconName } from '../shared/components/icon/icon.component';

interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  /** Sezioni che il backend riserva al ruolo SUPER_ADMIN */
  superAdminOnly?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, GlobalToastComponent, GlobalConfirmComponent, IconComponent],
  template: `
    <div class="flex h-dvh bg-brand-bg">
      <!-- Velo dietro al menu su schermi piccoli -->
      @if (menuOpen()) {
        <div class="fixed inset-0 z-30 bg-black/30 lg:hidden" (click)="menuOpen.set(false)" aria-hidden="true"></div>
      }

      <aside id="sidebar"
        class="fixed inset-y-0 left-0 z-40 w-64 bg-brand-secondary flex flex-col transition-transform duration-200 ease-out lg:static lg:translate-x-0"
        [class.-translate-x-full]="!menuOpen()">
        <div class="px-5 pt-5 pb-4">
          <a routerLink="/dashboard" class="block">
            <span class="block text-xl font-bold font-heading leading-tight">Ca' del Friul</span>
            <span class="block text-xs text-brand-muted mt-0.5">Backoffice</span>
          </a>
        </div>
        <nav class="flex-1 overflow-y-auto px-3" aria-label="Sezioni">
          <ul class="space-y-0.5">
            @for (item of visibleNav(); track item.path) {
              <li>
                <a [routerLink]="item.path"
                  routerLinkActive="!bg-brand-surface !text-brand-text font-semibold shadow-[0_1px_2px_rgba(55,48,42,0.08)]"
                  [routerLinkActiveOptions]="{ exact: item.path === '/dashboard' }"
                  class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-brand-text/80 hover:text-brand-text hover:bg-brand-surface/60 transition-colors">
                  <app-icon [name]="item.icon" class="text-brand-gold" />
                  {{ item.label }}
                </a>
              </li>
            }
          </ul>
        </nav>
        <div class="p-3 border-t border-brand-text/10">
          <div class="flex items-center gap-3 px-2 py-2">
            <span class="flex-none w-9 h-9 rounded-full bg-brand-primary text-brand-text text-sm font-semibold flex items-center justify-center" aria-hidden="true">
              {{ initials() }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="block text-sm font-medium truncate">{{ auth.user()?.name }}</span>
              <span class="block text-xs text-brand-muted">{{ auth.roleLabel() }}</span>
            </span>
            <button type="button" (click)="logout()" aria-label="Esci"
              class="p-2 rounded-lg text-brand-muted hover:text-brand-destructive hover:bg-brand-surface/60 transition-colors" title="Esci">
              <app-icon name="logout" />
            </button>
          </div>
        </div>
      </aside>

      <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header class="h-14 flex-none flex items-center gap-3 px-4 lg:px-8 border-b border-brand-border bg-brand-bg">
          <button type="button" class="lg:hidden -ml-1 p-2 rounded-lg hover:bg-brand-secondary/60"
            (click)="menuOpen.set(!menuOpen())" [attr.aria-expanded]="menuOpen()" aria-controls="sidebar" aria-label="Apri il menu">
            <app-icon name="menu" />
          </button>
          <p class="text-sm text-brand-muted truncate">
            <span class="hidden sm:inline">Backoffice · </span><span class="text-brand-text font-medium">{{ pageTitle() }}</span>
          </p>
        </header>
        <main class="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
          <router-outlet />
        </main>
      </div>
    </div>

    <app-global-toast />
    <app-global-confirm />
  `,
})
export class AdminLayoutComponent {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly menuOpen = signal(false);
  readonly pageTitle = signal('');

  private readonly nav: NavItem[] = [
    { path: '/dashboard', label: 'Oggi', icon: 'home' },
    { path: '/planning', label: 'Planning camere', icon: 'grid', superAdminOnly: true },
    { path: '/reservations', label: 'Prenotazioni', icon: 'calendar', superAdminOnly: true },
    { path: '/bikes', label: 'Bici a noleggio', icon: 'bike' },
    { path: '/orders', label: 'Ordini', icon: 'bag', superAdminOnly: true },
    { path: '/rooms', label: 'Camere', icon: 'bed', superAdminOnly: true },
    { path: '/products', label: 'Prodotti', icon: 'box', superAdminOnly: true },
    { path: '/customers', label: 'Clienti', icon: 'users', superAdminOnly: true },
    { path: '/staff', label: 'Staff', icon: 'badge' },
  ];

  readonly visibleNav = computed(() =>
    this.nav.filter((i) => !i.superAdminOnly || this.auth.isSuperAdmin()));

  readonly initials = computed(() => {
    const name = this.auth.user()?.name ?? '';
    const parts = name.includes('@') ? [name] : name.split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
  });

  constructor() {
    this.updateTitle();
    this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd), takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        this.updateTitle();
        this.menuOpen.set(false);
      });
  }

  private updateTitle(): void {
    let r = this.route;
    while (r.firstChild) r = r.firstChild;
    // Durante la costruzione del layout lo snapshot può non essere ancora disponibile
    const title = r.snapshot?.data?.['title'] as string | undefined;
    this.pageTitle.set(title ?? '');
  }

  logout(): void {
    this.auth.logout();
  }
}
