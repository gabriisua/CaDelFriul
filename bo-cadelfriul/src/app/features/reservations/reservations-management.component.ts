import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ReservationService } from '../../core/services/reservation.service';
import { UiService } from '../../core/services/ui.service';
import { AdminRoomReservationResponse, AdminRoomReservationStatus } from '../../core/models/reservation.model';
import { RESERVATION_STATUS, shortId, statusMeta } from '../../shared/labels';
import { isoDay, nights } from '../../shared/format';

type View = 'upcoming' | 'pending' | 'past' | 'cancelled' | 'all';

@Component({
  selector: 'app-reservations-management',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold font-heading">Prenotazioni</h1>
          <p class="text-sm text-brand-muted mt-1">Soggiorni nelle camere, ordinati per data di arrivo.</p>
        </div>
        <label class="w-full sm:w-72">
          <span class="sr-only">Cerca prenotazioni</span>
          <input type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Cerca per ospite, camera o codice"
            class="w-full px-3 py-2 text-sm bg-brand-surface border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-ring" />
        </label>
      </div>

      <div class="flex flex-wrap gap-2" role="tablist" aria-label="Filtra le prenotazioni">
        @for (v of views; track v.key) {
          <button type="button" role="tab" [attr.aria-selected]="view() === v.key" (click)="view.set(v.key)"
            [class]="view() === v.key
              ? 'px-3 py-1.5 rounded-full text-sm border transition-colors bg-brand-text text-white border-brand-text'
              : 'px-3 py-1.5 rounded-full text-sm border transition-colors bg-brand-surface border-brand-border hover:border-brand-text/40'">
            {{ v.label }} <span class="num opacity-70">{{ counts()[v.key] }}</span>
          </button>
        }
      </div>

      @if (loading()) {
        <div class="flex justify-center py-16" aria-label="Caricamento">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold"></div>
        </div>
      } @else if (error()) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)] flex items-center justify-between gap-4" role="alert">
          <span>{{ error() }}</span>
          <button type="button" class="text-sm font-medium underline" (click)="load()">Riprova</button>
        </div>
      } @else if (visible().length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">{{ query() ? 'Nessuna prenotazione corrisponde alla ricerca.' : 'Nessuna prenotazione in questa vista.' }}</p>
        </div>
      } @else {
        <div class="bg-brand-surface rounded-xl border border-brand-border overflow-x-auto">
          <table class="min-w-full text-sm">
            <thead>
              <tr class="border-b border-brand-border text-xs text-brand-muted">
                <th scope="col" class="px-5 py-3 text-left font-semibold">Soggiorno</th>
                <th scope="col" class="px-5 py-3 text-left font-semibold">Camera</th>
                <th scope="col" class="px-5 py-3 text-left font-semibold">Ospite</th>
                <th scope="col" class="px-5 py-3 text-right font-semibold">Totale</th>
                <th scope="col" class="px-5 py-3 text-left font-semibold">Stato</th>
                <th scope="col" class="px-5 py-3"><span class="sr-only">Azioni</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-brand-border">
              @for (r of visible(); track r.id) {
                @let m = meta(r.status);
                @let n = nightsOf(r);
                <tr class="hover:bg-brand-bg/60 transition-colors" [class.text-brand-muted]="r.status === 'CANCELLED'">
                  <td class="px-5 py-3 whitespace-nowrap">
                    <span class="block font-medium num" [class.line-through]="r.status === 'CANCELLED'">
                      {{ r.checkInDate | date: 'EEE d MMM' }} → {{ r.checkOutDate | date: 'EEE d MMM yyyy' }}
                    </span>
                    <span class="block text-xs text-brand-muted">
                      {{ n === 1 ? '1 notte' : n + ' notti' }} · #{{ code(r.id) }}
                      @if (r.checkInDate === today && r.status !== 'CANCELLED') { · <strong class="text-brand-gold">arriva oggi</strong> }
                      @else if (r.checkInDate < today && r.checkOutDate > today && r.status === 'CONFIRMED') { · <strong class="text-brand-gold">in casa</strong> }
                    </span>
                  </td>
                  <td class="px-5 py-3 whitespace-nowrap">{{ r.room.name }}</td>
                  <td class="px-5 py-3 whitespace-nowrap">{{ r.customerEmail }}</td>
                  <td class="px-5 py-3 whitespace-nowrap text-right num font-medium">{{ r.totalPrice | currency: 'EUR' }}</td>
                  <td class="px-5 py-3 whitespace-nowrap">
                    <span [class]="'pill ' + m.tone">{{ m.label }}</span>
                    @if (r.refundedAt) { <span class="pill ml-1">Rimborsata</span> }
                  </td>
                  <td class="px-5 py-3 whitespace-nowrap text-right">
                    @if (busyId() === r.id) {
                      <span class="text-xs text-brand-muted">Salvataggio…</span>
                    } @else {
                    @if (r.paidOnline && !r.refundedAt) {
                      <button type="button" (click)="refund(r)"
                        class="mr-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-brand-border hover:bg-brand-bg">Rimborsa</button>
                    }
                    @if (r.checkOutDate >= today) {
                      @if (r.status === 'PENDING') {
                        <button type="button" (click)="setStatus(r, 'CONFIRMED')"
                          class="px-3 py-1.5 text-xs font-medium rounded-lg border border-brand-border hover:bg-brand-bg">Conferma</button>
                      }
                      @if (r.status !== 'CANCELLED') {
                        <button type="button" (click)="setStatus(r, 'CANCELLED')"
                          class="ml-1 px-3 py-1.5 text-xs font-medium rounded-lg text-brand-destructive hover:bg-[var(--state-danger-bg)]">Annulla</button>
                      }
                    }
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>
  `,
})
export class ReservationsManagementComponent {
  private readonly reservationService = inject(ReservationService);
  private readonly ui = inject(UiService);

  readonly today = isoDay();
  readonly views: { key: View; label: string }[] = [
    { key: 'upcoming', label: 'Prossime' },
    { key: 'pending', label: 'In attesa di pagamento' },
    { key: 'past', label: 'Passate' },
    { key: 'cancelled', label: 'Annullate' },
    { key: 'all', label: 'Tutte' },
  ];

  readonly reservations = signal<AdminRoomReservationResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly view = signal<View>('upcoming');
  readonly query = signal('');
  readonly busyId = signal<string | null>(null);

  private matches(r: AdminRoomReservationResponse, v: View): boolean {
    switch (v) {
      case 'upcoming': return r.status !== 'CANCELLED' && r.checkOutDate >= this.today;
      case 'pending': return r.status === 'PENDING';
      case 'past': return r.status !== 'CANCELLED' && r.checkOutDate < this.today;
      case 'cancelled': return r.status === 'CANCELLED';
      default: return true;
    }
  }

  readonly counts = computed(() => {
    const list = this.reservations();
    return Object.fromEntries(this.views.map((v) => [v.key, list.filter((r) => this.matches(r, v.key)).length])) as Record<View, number>;
  });

  readonly visible = computed(() => {
    const v = this.view();
    const q = this.query().trim().toLowerCase();
    const list = this.reservations()
      .filter((r) => this.matches(r, v))
      .filter((r) => !q || [r.customerEmail, r.room?.name, r.id].some((s) => s?.toLowerCase().includes(q)));
    // Le passate dalla più recente, le altre in ordine di arrivo
    return [...list].sort((a, b) => v === 'past' || v === 'cancelled'
      ? b.checkInDate.localeCompare(a.checkInDate)
      : a.checkInDate.localeCompare(b.checkInDate));
  });

  readonly meta = (s: string) => statusMeta(RESERVATION_STATUS, s);
  readonly code = shortId;
  readonly nightsOf = (r: AdminRoomReservationResponse) => nights(r.checkInDate, r.checkOutDate);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.reservationService.getAdminReservations().subscribe({
      next: (list) => {
        this.reservations.set(list);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.status === 403 ? 'Il tuo ruolo non può vedere le prenotazioni.' : 'Non è stato possibile caricare le prenotazioni.');
        this.loading.set(false);
      },
    });
  }

  async refund(r: AdminRoomReservationResponse): Promise<void> {
    const ok = await this.ui.confirm('Rimborsare la prenotazione?',
      `Rimborso totale di ${r.totalPrice.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })} su Stripe a ${r.customerEmail}. La prenotazione viene annullata e la camera torna libera.`,
      'Rimborsa', true);
    if (!ok) return;
    this.busyId.set(r.id);
    this.reservationService.refund(r.id).subscribe({
      next: (u) => {
        this.reservations.update((list) => list.map((x) => (x.id === u.id ? { ...x, ...u, room: x.room } : x)));
        this.busyId.set(null);
        this.ui.showSuccess('Rimborso eseguito e prenotazione annullata.');
      },
      error: (err) => {
        this.busyId.set(null);
        this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Rimborso non riuscito.');
      },
    });
  }

  async setStatus(r: AdminRoomReservationResponse, status: AdminRoomReservationStatus): Promise<void> {
    const when = `${r.room.name}, ${new Date(r.checkInDate).toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}`;
    const ok = status === 'CANCELLED'
      ? await this.ui.confirm('Annullare la prenotazione?', `${when} per ${r.customerEmail}. La camera tornerà disponibile. L'eventuale rimborso va gestito su Stripe.`, 'Annulla prenotazione', true)
      : await this.ui.confirm('Confermare la prenotazione?', `${when} per ${r.customerEmail}. Usalo solo se il pagamento è stato ricevuto fuori dal sito.`, 'Conferma prenotazione');
    if (!ok) return;

    this.busyId.set(r.id);
    this.reservationService.updateReservationStatus(r.id, status).subscribe({
      next: (updated) => {
        this.reservations.update((list) => list.map((x) => (x.id === updated.id ? { ...x, status: updated.status } : x)));
        this.busyId.set(null);
        this.ui.showSuccess(status === 'CANCELLED' ? 'Prenotazione annullata.' : 'Prenotazione confermata.');
      },
      error: (err) => {
        this.busyId.set(null);
        this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Modifica non riuscita. Riprova.');
      },
    });
  }
}
