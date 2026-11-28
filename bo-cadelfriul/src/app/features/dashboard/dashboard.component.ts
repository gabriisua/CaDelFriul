import { Component, WritableSignal, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Observable, catchError, map, of } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { OrderService } from '../../core/services/order.service';
import { ReservationService } from '../../core/services/reservation.service';
import { RoomService } from '../../core/services/room.service';
import { Order } from '../../core/models/order.model';
import { AdminRoomReservationResponse } from '../../core/models/reservation.model';
import { Room } from '../../core/models/room.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { BikeTodayComponent } from './bike-today.component';
import { ORDER_STATUS, shortId, statusMeta } from '../../shared/labels';
import { customerName, isoDay, nights } from '../../shared/format';

/** Esito di un blocco: dati, errore o sezione non visibile al ruolo. */
type Block<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'error' } | { state: 'forbidden' };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent, BikeTodayComponent],
  template: `
    <div class="max-w-6xl">
      <header class="mb-8">
        <h1 class="text-3xl sm:text-4xl font-bold font-heading">{{ greeting() }}{{ firstName() ? ', ' + firstName() : '' }}</h1>
        <p class="text-brand-muted mt-2 first-letter:uppercase">
          {{ now | date: 'EEEE d MMMM' }}
          @if (stays().state === 'ok') {
            · {{ plural(arrivals().length, 'arrivo', 'arrivi') }} e {{ plural(departures().length, 'partenza', 'partenze') }} oggi
          }
        </p>
      </header>

      @if (!auth.isSuperAdmin()) {
        <div class="rounded-xl border border-brand-border bg-brand-surface p-6 max-w-xl">
          <p class="font-semibold">Accesso con ruolo {{ auth.roleLabel() }}</p>
          <p class="text-sm text-brand-muted mt-1">
            Prenotazioni, ordini e camere sono visibili solo agli amministratori. Chiedi a un amministratore di abilitare il tuo ruolo se ti servono.
          </p>
        </div>
        <div class="max-w-xl mt-6"><app-bike-today /></div>
      } @else {
        <div class="grid gap-6 grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] items-start [&>*]:min-w-0">

          <!-- ============ Ospiti di oggi ============ -->
          <section class="rounded-2xl bg-brand-surface border border-brand-border" aria-labelledby="guests-title">
            <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 sm:px-6 pt-5 pb-4">
              <h2 id="guests-title" class="text-xl font-semibold">Ospiti di oggi</h2>
              @if (occupancy(); as o) {
                <span class="text-sm text-brand-muted num">{{ o.busy }} di {{ o.total }} camere occupate stanotte</span>
              }
            </div>

            @switch (stays().state) {
              @case ('loading') { <div class="px-6 pb-6"><div class="h-24 rounded-xl bg-brand-bg animate-pulse"></div></div> }
              @case ('error') {
                <div class="px-6 pb-6 text-sm text-[var(--state-danger-fg)] flex items-center justify-between" role="alert">
                  Prenotazioni non disponibili. <button type="button" class="underline font-medium" (click)="load()">Riprova</button>
                </div>
              }
              @case ('ok') {
                <div class="grid sm:grid-cols-2 border-t border-brand-border">
                  <div class="px-6 py-5 sm:border-r border-brand-border">
                    <h3 class="flex items-center gap-2 text-sm font-semibold mb-3">
                      <app-icon name="arrowIn" class="text-brand-gold" /> Arrivi
                      <span class="num text-brand-muted font-normal">{{ arrivals().length }}</span>
                    </h3>
                    @if (arrivals().length === 0) {
                      <p class="text-sm text-brand-muted">Nessun arrivo previsto.</p>
                    } @else {
                      <ul class="space-y-3">
                        @for (r of arrivals(); track r.id) {
                          <li>
                            <p class="font-medium">{{ r.room.name }}</p>
                            <p class="text-sm text-brand-muted truncate">{{ r.customerEmail }} · {{ plural(nightsOf(r), 'notte', 'notti') }}</p>
                            @if (r.status === 'PENDING') { <span class="pill gold mt-1">Pagamento in attesa</span> }
                          </li>
                        }
                      </ul>
                    }
                  </div>
                  <div class="px-6 py-5 border-t sm:border-t-0 border-brand-border">
                    <h3 class="flex items-center gap-2 text-sm font-semibold mb-3">
                      <app-icon name="arrowOut" class="text-brand-gold" /> Partenze
                      <span class="num text-brand-muted font-normal">{{ departures().length }}</span>
                    </h3>
                    @if (departures().length === 0) {
                      <p class="text-sm text-brand-muted">Nessuna partenza prevista.</p>
                    } @else {
                      <ul class="space-y-3">
                        @for (r of departures(); track r.id) {
                          <li>
                            <p class="font-medium">{{ r.room.name }}</p>
                            <p class="text-sm text-brand-muted truncate">{{ r.customerEmail }}</p>
                          </li>
                        }
                      </ul>
                    }
                  </div>
                </div>

                <div class="border-t border-brand-border px-6 py-5">
                  <h3 class="text-sm font-semibold mb-3">Prossimi 7 giorni</h3>
                  @if (nextWeek().length === 0) {
                    <p class="text-sm text-brand-muted">Nessun arrivo nei prossimi giorni.</p>
                  } @else {
                    <ol class="divide-y divide-brand-border">
                      @for (r of nextWeek(); track r.id) {
                        <li class="flex items-center gap-4 py-2.5 text-sm">
                          <span class="w-20 sm:w-24 flex-none text-brand-muted first-letter:uppercase">{{ r.checkInDate | date: 'EEE d MMM' }}</span>
                          <span class="flex-1 min-w-0 truncate"><span class="font-medium">{{ r.room.name }}</span> · {{ r.customerEmail }}</span>
                          <span class="flex-none text-brand-muted num">{{ plural(nightsOf(r), 'notte', 'notti') }}</span>
                        </li>
                      }
                    </ol>
                  }
                  <a routerLink="/reservations" class="inline-flex items-center gap-1 mt-3 text-sm font-medium text-brand-gold hover:underline">
                    Tutte le prenotazioni <app-icon name="chevronRight" [size]="16" />
                  </a>
                </div>
              }
            }
          </section>

          <div class="space-y-6">
            <!-- ============ Ordini da preparare ============ -->
            <section class="rounded-2xl bg-brand-surface border border-brand-border px-6 py-5" aria-labelledby="orders-title">
              <div class="flex items-baseline justify-between gap-4 mb-3">
                <h2 id="orders-title" class="text-xl font-semibold">Ordini da preparare</h2>
                @if (orders().state === 'ok') { <span class="num text-brand-muted">{{ toShip().length }}</span> }
              </div>
              @switch (orders().state) {
                @case ('loading') { <div class="h-16 rounded-xl bg-brand-bg animate-pulse"></div> }
                @case ('error') {
                  <p class="text-sm text-[var(--state-danger-fg)]" role="alert">Ordini non disponibili. <button type="button" class="underline font-medium" (click)="load()">Riprova</button></p>
                }
                @case ('ok') {
                  @if (toShip().length === 0) {
                    <p class="text-sm text-brand-muted flex items-center gap-2"><app-icon name="check" class="text-[var(--state-success-fg)]" /> Nessun ordine da spedire.</p>
                  } @else {
                    <ul class="divide-y divide-brand-border -mx-2">
                      @for (o of toShip().slice(0, 5); track o.id) {
                        @let m = orderMeta(o.status);
                        <li>
                          <a [routerLink]="['/orders', o.id]" class="flex items-center gap-3 px-2 py-2.5 rounded-lg hover:bg-brand-bg">
                            <span class="flex-1 min-w-0">
                              <span class="block font-medium truncate">{{ name(o) }}</span>
                              <span class="block text-xs text-brand-muted">#{{ code(o.id) }} · {{ o.createdAt | date: 'd MMM' }}</span>
                            </span>
                            <span [class]="'pill ' + m.tone">{{ m.label }}</span>
                            <span class="num font-medium w-20 text-right">{{ o.totalAmount | currency: 'EUR' }}</span>
                          </a>
                        </li>
                      }
                    </ul>
                    @if (toShip().length > 5) {
                      <a routerLink="/orders" class="inline-flex items-center gap-1 mt-3 text-sm font-medium text-brand-gold hover:underline">
                        Altri {{ toShip().length - 5 }} ordini <app-icon name="chevronRight" [size]="16" />
                      </a>
                    }
                  }
                }
              }
            </section>

            <app-bike-today />

            <!-- ============ Da controllare ============ -->
            <section class="rounded-2xl bg-brand-surface border border-brand-border px-6 py-5" aria-labelledby="check-title">
              <h2 id="check-title" class="text-xl font-semibold mb-3">Da controllare</h2>
              @if (stays().state === 'ok' && orders().state === 'ok') {
                @if (pendingStays().length === 0 && unpaidOrders().length === 0) {
                  <p class="text-sm text-brand-muted flex items-center gap-2"><app-icon name="check" class="text-[var(--state-success-fg)]" /> Nessun pagamento in sospeso.</p>
                } @else {
                  <ul class="space-y-2 text-sm">
                    @if (pendingStays().length > 0) {
                      <li>
                        <a routerLink="/reservations" class="flex items-center justify-between gap-3 p-3 rounded-lg bg-[var(--state-gold-bg)] text-[var(--state-gold-fg)] hover:brightness-[0.98]">
                          <span>{{ plural(pendingStays().length, 'prenotazione', 'prenotazioni') }} in attesa di pagamento</span>
                          <app-icon name="chevronRight" [size]="16" />
                        </a>
                      </li>
                    }
                    @if (unpaidOrders().length > 0) {
                      <li>
                        <a routerLink="/orders" class="flex items-center justify-between gap-3 p-3 rounded-lg bg-brand-bg hover:bg-brand-secondary/50">
                          <span>{{ plural(unpaidOrders().length, 'ordine', 'ordini') }} con pagamento non completato</span>
                          <app-icon name="chevronRight" [size]="16" />
                        </a>
                      </li>
                    }
                  </ul>
                  <p class="text-xs text-brand-muted mt-3">Le prenotazioni non pagate si annullano da sole dopo 30 minuti.</p>
                }
              } @else {
                <div class="h-12 rounded-xl bg-brand-bg animate-pulse"></div>
              }
            </section>

            <!-- ============ Andamento ============ -->
            @if (stays().state === 'ok' && orders().state === 'ok') {
              <section class="rounded-2xl border border-brand-border px-6 py-5" aria-labelledby="trend-title">
                <h2 id="trend-title" class="text-sm font-semibold mb-3">Ultimi 30 giorni</h2>
                <dl class="grid grid-cols-2 gap-4">
                  <div>
                    <dt class="text-xs text-brand-muted">Negozio online</dt>
                    <dd class="text-lg font-semibold num">{{ shopRevenue30() | currency: 'EUR' }}</dd>
                  </div>
                  <div>
                    <dt class="text-xs text-brand-muted">Soggiorni conclusi</dt>
                    <dd class="text-lg font-semibold num">{{ stayRevenue30() | currency: 'EUR' }}</dd>
                  </div>
                </dl>
              </section>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DashboardComponent {
  protected readonly auth = inject(AuthService);
  private readonly orderService = inject(OrderService);
  private readonly reservationService = inject(ReservationService);
  private readonly roomService = inject(RoomService);

  readonly now = new Date();
  readonly today = isoDay(this.now);

  readonly stays = signal<Block<AdminRoomReservationResponse[]>>({ state: 'loading' });
  readonly orders = signal<Block<Order[]>>({ state: 'loading' });
  readonly rooms = signal<Block<Room[]>>({ state: 'loading' });

  readonly greeting = computed(() => {
    const h = this.now.getHours();
    return h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  });
  readonly firstName = computed(() => { const n = this.auth.user()?.name ?? ''; return n.includes('@') ? '' : n.split(/\s+/)[0]; });

  private readonly active = computed(() => {
    const b = this.stays();
    return b.state === 'ok' ? b.data.filter((r) => r.status !== 'CANCELLED') : [];
  });
  readonly arrivals = computed(() => this.active().filter((r) => r.checkInDate === this.today));
  readonly departures = computed(() => this.active().filter((r) => r.checkOutDate === this.today));
  readonly nextWeek = computed(() => {
    const limit = isoDay(new Date(this.now.getTime() + 7 * 86_400_000));
    return this.active()
      .filter((r) => r.checkInDate > this.today && r.checkInDate <= limit)
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
  });
  readonly pendingStays = computed(() => this.active().filter((r) => r.status === 'PENDING'));

  readonly occupancy = computed(() => {
    const rb = this.rooms();
    if (rb.state !== 'ok' || this.stays().state !== 'ok') return null;
    const total = rb.data.filter((r) => !(r as Room & { archived?: boolean }).archived && !r.isArchived).length;
    const busy = new Set(this.active()
      .filter((r) => r.status === 'CONFIRMED' && r.checkInDate <= this.today && r.checkOutDate > this.today)
      .map((r) => r.room.id)).size;
    return { busy, total };
  });

  private readonly orderList = computed(() => {
    const b = this.orders();
    return b.state === 'ok' ? b.data : [];
  });
  readonly toShip = computed(() => this.orderList()
    .filter((o) => o.status === 'PAID' || o.status === 'PROCESSING')
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  readonly unpaidOrders = computed(() => this.orderList().filter((o) => o.status === 'PENDING'));

  private readonly since30 = new Date(this.now.getTime() - 30 * 86_400_000);
  readonly shopRevenue30 = computed(() => this.orderList()
    .filter((o) => o.status !== 'PENDING' && o.status !== 'CANCELLED' && new Date(o.createdAt) >= this.since30)
    .reduce((s, o) => s + Number(o.totalAmount), 0));
  readonly stayRevenue30 = computed(() => {
    const from = isoDay(this.since30);
    return this.active()
      .filter((r) => r.status === 'CONFIRMED' && r.checkOutDate <= this.today && r.checkOutDate > from)
      .reduce((s, r) => s + Number(r.totalPrice), 0);
  });

  readonly orderMeta = (s: string) => statusMeta(ORDER_STATUS, s);
  readonly code = shortId;
  readonly name = (o: Order) => customerName(o.customer);
  readonly nightsOf = (r: AdminRoomReservationResponse) => nights(r.checkInDate, r.checkOutDate);
  readonly plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  constructor() {
    this.load();
  }

  load(): void {
    if (!this.auth.isSuperAdmin()) return;
    this.track(this.stays, this.reservationService.getAdminReservations());
    this.track(this.orders, this.orderService.getOrders());
    this.track(this.rooms, this.roomService.getRooms());
  }

  private track<T>(target: WritableSignal<Block<T>>, source: Observable<T>): void {
    target.set({ state: 'loading' });
    source.pipe(
      map((data) => ({ state: 'ok', data }) as Block<T>),
      catchError((err) => of((err?.status === 403 ? { state: 'forbidden' } : { state: 'error' }) as Block<T>)),
    ).subscribe((b) => target.set(b));
  }
}
