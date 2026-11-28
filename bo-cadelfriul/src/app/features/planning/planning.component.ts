import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ReservationService } from '../../core/services/reservation.service';
import { RoomService } from '../../core/services/room.service';
import { AdminRoomReservationResponse } from '../../core/models/reservation.model';
import { Room } from '../../core/models/room.model';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { RESERVATION_STATUS, shortId, statusMeta } from '../../shared/labels';
import { isoDay, nights } from '../../shared/format';

const DAYS = 21;
const DAY_MS = 86_400_000;

interface Bar {
  r: AdminRoomReservationResponse;
  /** colonne della griglia (1 = prima colonna dei giorni) */
  start: number;
  end: number;
  cutLeft: boolean;
  cutRight: boolean;
}

@Component({
  selector: 'app-planning',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent, ModalComponent],
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold font-heading">Planning camere</h1>
          <p class="text-sm text-brand-muted mt-1">
            {{ from() | date: 'd MMMM' }} – {{ lastDay() | date: 'd MMMM yyyy' }} · occupazione media {{ occupancy() }}%
          </p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" class="btn btn-secondary btn-sm" (click)="shift(-7)" aria-label="Settimana precedente"><app-icon name="chevronLeft" [size]="16" /></button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="goToday()">Oggi</button>
          <button type="button" class="btn btn-secondary btn-sm" (click)="shift(7)" aria-label="Settimana successiva"><app-icon name="chevronRight" [size]="16" /></button>
        </div>
      </div>

      <div class="flex flex-wrap gap-4 text-xs text-brand-muted" aria-hidden="true">
        <span class="flex items-center gap-1.5"><span class="w-4 h-3 rounded bg-brand-text"></span>Confermata</span>
        <span class="flex items-center gap-1.5"><span class="w-4 h-3 rounded border-2 border-dashed border-brand-gold bg-[var(--state-gold-bg)]"></span>In attesa di pagamento</span>
        <span class="flex items-center gap-1.5"><span class="w-4 h-3 rounded bg-brand-secondary"></span>Fine settimana</span>
      </div>

      @if (loading()) {
        <div class="h-64 rounded-xl bg-brand-surface border border-brand-border animate-pulse"></div>
      } @else if (error()) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">{{ error() }}</div>
      } @else {
        <div class="bg-brand-surface rounded-xl border border-brand-border overflow-x-auto">
          <div class="grid min-w-[900px]" [style.grid-template-columns]="'150px repeat(' + days().length + ', minmax(38px, 1fr))'">
            <!-- intestazione giorni -->
            <div class="sticky left-0 z-20 bg-brand-surface border-b border-brand-border"></div>
            @for (d of days(); track d.iso) {
              <div class="border-b border-l border-brand-border py-2 text-center text-xs leading-tight"
                [class.bg-brand-secondary/40]="d.weekend" [class.!bg-brand-text]="d.today" [class.text-white]="d.today">
                <span class="block first-letter:uppercase" [class.text-brand-muted]="!d.today">{{ d.date | date: 'EEEEEE' }}</span>
                <span class="block font-semibold num">{{ d.date | date: 'd' }}</span>
              </div>
            }

            <!-- righe camere -->
            @for (row of rows(); track row.room.id; let ri = $index) {
              <div class="sticky left-0 z-10 bg-brand-surface border-b border-brand-border px-4 py-3 text-sm font-medium flex items-center"
                [style.grid-row]="ri + 2">
                {{ row.room.name }}
              </div>
              @for (d of days(); track d.iso; let i = $index) {
                <div class="border-b border-l border-brand-border" [class.bg-brand-secondary/40]="d.weekend"
                  [class.bg-[#f3e6cf]]="d.today" [style.grid-row]="ri + 2" [style.grid-column]="i + 2"></div>
              }
              @for (bar of row.bars; track bar.r.id) {
                @let pending = bar.r.status === 'PENDING';
                <button type="button" (click)="selected.set(bar.r)"
                  class="relative z-[5] my-2 mx-0.5 px-2 text-left text-xs font-medium truncate h-9 flex items-center transition-[filter] hover:brightness-110 focus-visible:z-30"
                  [class]="(pending
                      ? 'relative z-[5] my-2 mx-0.5 px-2 text-left text-xs font-medium truncate h-9 flex items-center border-2 border-dashed border-brand-gold bg-[var(--state-gold-bg)] text-[var(--state-gold-fg)]'
                      : 'relative z-[5] my-2 mx-0.5 px-2 text-left text-xs font-medium truncate h-9 flex items-center bg-brand-text text-white hover:brightness-125')
                    + (bar.cutLeft ? ' rounded-l-none' : ' rounded-l-lg') + (bar.cutRight ? ' rounded-r-none' : ' rounded-r-lg')"
                  [style.grid-row]="ri + 2" [style.grid-column]="(bar.start + 1) + ' / ' + (bar.end + 1)"
                  [attr.aria-label]="row.room.name + ', ' + bar.r.customerEmail + ', dal ' + bar.r.checkInDate + ' al ' + bar.r.checkOutDate">
                  {{ bar.r.customerEmail.split('@')[0] }}
                </button>
              }
            }
          </div>
        </div>
        <p class="text-xs text-brand-muted">Ogni barra copre le notti: dal giorno di arrivo a quello prima della partenza. Tocca una barra per i dettagli.</p>
      }
    </div>

    @if (selected(); as r) {
      @let m = meta(r.status);
      <app-modal [title]="r.room.name" [subtitle]="'Prenotazione #' + code(r.id)" (closed)="selected.set(null)">
        <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
          <div class="col-span-2"><dt class="text-brand-muted text-xs">Ospite</dt><dd class="font-medium break-all">{{ r.customerEmail }}</dd></div>
          <div><dt class="text-brand-muted text-xs">Arrivo</dt><dd class="first-letter:uppercase">{{ r.checkInDate | date: 'EEE d MMMM' }}</dd></div>
          <div><dt class="text-brand-muted text-xs">Partenza</dt><dd class="first-letter:uppercase">{{ r.checkOutDate | date: 'EEE d MMMM' }}</dd></div>
          <div><dt class="text-brand-muted text-xs">Notti</dt><dd class="num">{{ nightsOf(r) }}</dd></div>
          <div><dt class="text-brand-muted text-xs">Totale</dt><dd class="num font-semibold">{{ r.totalPrice | currency: 'EUR' }}</dd></div>
          <div class="col-span-2"><dt class="sr-only">Stato</dt><dd><span [class]="'pill ' + m.tone">{{ m.label }}</span></dd></div>
        </dl>
        <div class="flex justify-end pt-5">
          <a routerLink="/reservations" class="btn btn-secondary">Apri in Prenotazioni</a>
        </div>
      </app-modal>
    }
  `,
})
export class PlanningComponent {
  private readonly reservationsApi = inject(ReservationService);
  private readonly roomsApi = inject(RoomService);

  readonly today = isoDay();
  readonly from = signal(this.startOfWeek(new Date()));
  readonly loading = signal(true);
  readonly error = signal('');
  readonly rooms = signal<Room[]>([]);
  readonly reservations = signal<AdminRoomReservationResponse[]>([]);
  readonly selected = signal<AdminRoomReservationResponse | null>(null);

  readonly meta = (s: string) => statusMeta(RESERVATION_STATUS, s);
  readonly code = shortId;
  readonly nightsOf = (r: AdminRoomReservationResponse) => nights(r.checkInDate, r.checkOutDate);

  readonly days = computed(() => Array.from({ length: DAYS }, (_, i) => {
    const f = this.from();
    const date = new Date(f.getFullYear(), f.getMonth(), f.getDate() + i);
    const iso = isoDay(date);
    return { date, iso, weekend: date.getDay() === 0 || date.getDay() === 6, today: iso === this.today };
  }));
  readonly lastDay = computed(() => this.days()[DAYS - 1].date);

  readonly rows = computed(() => {
    const days = this.days();
    const first = days[0].iso;
    const last = days[DAYS - 1].date;
    const afterLast = isoDay(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1));
    const index = (iso: string) => Math.round((Date.parse(iso) - Date.parse(first)) / DAY_MS);
    return this.rooms()
      .filter((room) => !(room as Room & { archived?: boolean }).archived && !room.isArchived)
      .map((room) => ({
        room,
        bars: this.reservations()
          .filter((r) => r.room.id === room.id && r.status !== 'CANCELLED' && r.checkInDate < afterLast && r.checkOutDate > first)
          .map((r): Bar => ({
            r,
            start: Math.max(0, index(r.checkInDate)) + 1,
            end: Math.min(DAYS, index(r.checkOutDate)) + 1,
            cutLeft: r.checkInDate < first,
            cutRight: r.checkOutDate > afterLast,
          })),
      }));
  });

  /** Notti occupate (confermate) / notti disponibili nel periodo mostrato */
  readonly occupancy = computed(() => {
    const rows = this.rows();
    if (rows.length === 0) return 0;
    const busy = rows.reduce((s, row) => s + row.bars.filter((b) => b.r.status === 'CONFIRMED').reduce((n, b) => n + (b.end - b.start), 0), 0);
    return Math.round((busy / (rows.length * DAYS)) * 100);
  });

  constructor() {
    forkJoin({ rooms: this.roomsApi.getRooms(), res: this.reservationsApi.getAdminReservations() }).subscribe({
      next: ({ rooms, res }) => {
        this.rooms.set(rooms);
        this.reservations.set(res);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.status === 403 ? 'Il tuo ruolo non può vedere il planning.' : 'Non è stato possibile caricare il planning.');
        this.loading.set(false);
      },
    });
  }

  shift(days: number): void {
    const f = this.from();
    this.from.set(new Date(f.getFullYear(), f.getMonth(), f.getDate() + days));
  }

  goToday(): void {
    this.from.set(this.startOfWeek(new Date()));
  }

  /** Lunedì della settimana corrente, a mezzanotte locale */
  private startOfWeek(d: Date): Date {
    const day = (d.getDay() + 6) % 7;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  }
}
