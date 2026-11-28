import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { BikeService } from '../../core/services/bike.service';
import { Bike, BikeRental } from '../../core/models/bike.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { BIKE_TYPE } from '../../shared/labels';
import { isoDay } from '../../shared/format';

/** Riquadro "Bici oggi" della dashboard: consegne, bici in giro, ritardi e manutenzione. */
@Component({
  selector: 'app-bike-today',
  standalone: true,
  imports: [RouterLink, IconComponent],
  template: `
    <section class="rounded-2xl bg-brand-surface border border-brand-border px-6 py-5" aria-labelledby="bike-title">
      <div class="flex items-baseline justify-between gap-4 mb-3">
        <h2 id="bike-title" class="text-xl font-semibold">Bici oggi</h2>
        @if (state() === 'ok') { <span class="text-sm text-brand-muted num">{{ inUse().length }} in giro</span> }
      </div>
      @switch (state()) {
        @case ('loading') { <div class="h-12 rounded-xl bg-brand-bg animate-pulse"></div> }
        @case ('error') { <p class="text-sm text-brand-muted">Noleggi non disponibili.</p> }
        @default {
          @if (toHand().length === 0 && late().length === 0 && broken().length === 0) {
            <p class="text-sm text-brand-muted flex items-center gap-2"><app-icon name="check" class="text-[var(--state-success-fg)]" /> Nessuna consegna da fare.</p>
          } @else {
            <ul class="space-y-2 text-sm">
              @for (r of toHand(); track r.id) {
                <li class="flex justify-between gap-3"><span class="truncate">{{ typeName(r.type) }} per {{ r.userId }}</span><span class="pill gold">Da consegnare</span></li>
              }
              @for (r of late(); track r.id) {
                <li class="flex justify-between gap-3"><span class="truncate">{{ r.bikeLabel }} · {{ r.userId }}</span><span class="pill danger">In ritardo</span></li>
              }
              @if (broken().length > 0) {
                <li class="flex justify-between gap-3"><span>{{ broken().length === 1 ? '1 bici' : broken().length + ' bici' }} in manutenzione</span><span class="pill danger">Ferma</span></li>
              }
            </ul>
          }
          <a routerLink="/bikes" class="inline-flex items-center gap-1 mt-3 text-sm font-medium text-brand-gold hover:underline">
            Vai alle bici <app-icon name="chevronRight" [size]="16" />
          </a>
        }
      }
    </section>
  `,
})
export class BikeTodayComponent {
  private readonly api = inject(BikeService);
  private readonly today = isoDay();
  readonly state = signal<'loading' | 'ok' | 'error'>('loading');
  readonly rentals = signal<BikeRental[]>([]);
  readonly bikes = signal<Bike[]>([]);

  readonly toHand = computed(() => this.rentals().filter((r) => r.status === 'BOOKED' && r.startDate <= this.today && r.endDate >= this.today));
  readonly inUse = computed(() => this.rentals().filter((r) => r.status === 'PICKED_UP'));
  readonly late = computed(() => this.inUse().filter((r) => r.endDate < this.today));
  readonly broken = computed(() => this.bikes().filter((b) => b.status === 'MAINTENANCE'));
  readonly typeName = (t: string) => BIKE_TYPE[t] ?? t;

  constructor() {
    forkJoin({ r: this.api.rentals(this.today), b: this.api.bikes() }).subscribe({
      next: ({ r, b }) => { this.rentals.set(r); this.bikes.set(b); this.state.set('ok'); },
      error: () => this.state.set('error'),
    });
  }
}
