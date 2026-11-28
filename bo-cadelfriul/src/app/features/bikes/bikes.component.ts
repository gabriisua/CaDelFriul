import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';

import { BikeService } from '../../core/services/bike.service';
import { UiService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { Bike, BikeRental, DepositStatus } from '../../core/models/bike.model';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { BIKE_TYPE, DEPOSIT_STATUS, RENTAL_STATUS, statusMeta } from '../../shared/labels';
import { isoDay } from '../../shared/format';
import { BikeFleetComponent } from './bike-fleet.component';
import { BikeRatesComponent } from './bike-rates.component';

type Tab = 'rentals' | 'fleet' | 'rates';
type RentalView = 'today' | 'upcoming' | 'history';

@Component({
  selector: 'app-bikes',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule, ModalComponent, BikeFleetComponent, BikeRatesComponent],
  template: `
    <div class="max-w-6xl space-y-6">
      <div>
        <h1 class="text-3xl font-bold font-heading">Bici a noleggio</h1>
        <p class="text-sm text-brand-muted mt-1">Noleggi a giornata per gli ospiti. Noleggio e cauzione si pagano in struttura.</p>
      </div>

      <div class="flex items-center gap-1 border-b border-brand-border" role="tablist" aria-label="Sezioni bici">
        @for (t of tabs; track t.key) {
          <button type="button" role="tab" [attr.aria-selected]="tab() === t.key" (click)="tab.set(t.key)"
            [class]="tab() === t.key
              ? '-mb-px px-4 py-2 text-sm font-semibold border-b-2 border-brand-text'
              : '-mb-px px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-text border-b-2 border-transparent'">
            {{ t.label }}
          </button>
        }
      </div>

      @switch (tab()) {
        @case ('fleet') { <app-bike-fleet (changed)="load()" /> }
        @case ('rates') { <app-bike-rates /> }
        @default {
          @if (loading()) {
            <div class="flex justify-center py-16" aria-label="Caricamento">
              <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold"></div>
            </div>
          } @else if (error()) {
            <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)] flex justify-between gap-4" role="alert">
              <span>{{ error() }}</span><button type="button" class="underline font-medium" (click)="load()">Riprova</button>
            </div>
          } @else {
            <!-- Riepilogo del banco -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
              @for (k of summary(); track k.label) {
                <div class="rounded-xl border border-brand-border bg-brand-surface px-4 py-3">
                  <p class="text-xs text-brand-muted">{{ k.label }}</p>
                  <p class="text-2xl font-semibold num mt-0.5" [class.text-[var(--state-danger-fg)]]="k.alert && k.value > 0">{{ k.value }}</p>
                </div>
              }
            </div>

            <div class="flex flex-wrap gap-2" role="tablist" aria-label="Periodo">
              @for (v of views; track v.key) {
                <button type="button" role="tab" [attr.aria-selected]="view() === v.key" (click)="view.set(v.key)"
                  [class]="view() === v.key
                    ? 'px-3 py-1.5 rounded-full text-sm border bg-brand-text text-white border-brand-text'
                    : 'px-3 py-1.5 rounded-full text-sm border bg-brand-surface border-brand-border hover:border-brand-text/40'">
                  {{ v.label }} <span class="num opacity-70">{{ viewCount()[v.key] }}</span>
                </button>
              }
            </div>

            @if (visible().length === 0) {
              <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
                <p class="font-medium">{{ emptyText() }}</p>
              </div>
            } @else {
              <ul class="space-y-3">
                @for (r of visible(); track r.id) {
                  @let sm = rentalMeta(r.status);
                  @let dm = depositMeta(r.depositStatus);
                  <li class="rounded-xl border border-brand-border bg-brand-surface p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4">
                    <div class="flex-1 min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="font-semibold">{{ typeName(r.type) }}{{ r.bikeLabel ? ' · ' + r.bikeLabel : '' }}</span>
                        <span [class]="'pill ' + sm.tone">{{ sm.label }}</span>
                        @if (isLate(r)) { <span class="pill danger">Rientro in ritardo</span> }
                      </div>
                      <p class="text-sm mt-1">
                        <span class="first-letter:uppercase inline-block">{{ r.startDate | date: 'EEE d MMM' }}</span>
                        @if (r.endDate !== r.startDate) { → {{ r.endDate | date: 'EEE d MMM' }} }
                        · {{ r.days === 1 ? '1 giorno' : r.days + ' giorni' }}
                      </p>
                      <p class="text-sm text-brand-muted truncate">{{ r.userId }} · {{ r.roomName }}</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 text-sm">
                      <span class="num font-semibold">{{ r.totalPrice | currency: 'EUR' }}</span>
                      @if (r.status !== 'CANCELLED') {
                        <span [class]="r.paid ? 'pill success' : 'pill gold'">{{ r.paid ? 'Pagato' : 'Da incassare' }}</span>
                        @if (r.status !== 'BOOKED') { <span [class]="'pill ' + dm.tone">{{ dm.label }}{{ r.depositRetained ? ' (' + (r.depositRetained | currency: 'EUR') + ')' : '' }}</span> }
                      }
                    </div>
                    <div class="flex gap-2 lg:justify-end lg:w-56">
                      @if (r.status === 'BOOKED') {
                        @if (r.startDate <= today) {
                          <button type="button" class="btn btn-primary btn-sm" (click)="openPickup(r)">Consegna</button>
                        } @else {
                          <span class="text-xs text-brand-muted self-center">Consegna dal {{ r.startDate | date: 'd MMM' }}</span>
                        }
                        <button type="button" class="btn btn-danger btn-sm" (click)="cancel(r)">Annulla</button>
                      } @else if (r.status === 'PICKED_UP') {
                        <button type="button" class="btn btn-primary btn-sm" (click)="openReturn(r)">Riconsegna</button>
                      } @else if (r.status === 'RETURNED' && r.kmDriven != null) {
                        <span class="text-xs text-brand-muted self-center">{{ r.kmDriven }} km{{ r.returnNotes ? ' · ' + r.returnNotes : '' }}</span>
                      }
                    </div>
                  </li>
                }
              </ul>
            }
          }
        }
      }
    </div>

    <!-- ============ Consegna ============ -->
    @if (pickupFor(); as r) {
      <app-modal title="Consegna bici" [subtitle]="r.userId + ' · ' + typeName(r.type) + ' · ' + (r.days === 1 ? '1 giorno' : r.days + ' giorni')" (closed)="pickupFor.set(null)">
        <form class="space-y-4" (ngSubmit)="confirmPickup(r)">
          <div>
            <label class="field-label" for="bike">Bici da consegnare</label>
            @if (freeBikes(r).length === 0) {
              <p class="text-sm p-3 rounded-lg bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]">
                Nessuna bici di tipo {{ typeName(r.type) }} in rimessa. Controlla la flotta o le bici in manutenzione.
              </p>
            } @else {
              <select id="bike" class="field" name="bike" [(ngModel)]="pickBikeId" required>
                @for (b of freeBikes(r); track b.id) {
                  <option [value]="b.id">{{ b.label }}{{ b.size ? ' · taglia ' + b.size : '' }} · {{ b.frameNumber }}</option>
                }
              </select>
            }
          </div>
          <label class="check"><input type="checkbox" name="paid" [(ngModel)]="pickPaid" />
            <span>Noleggio incassato <strong class="num">{{ r.totalPrice | currency: 'EUR' }}</strong><span class="field-hint">Si può incassare anche alla riconsegna.</span></span>
          </label>
          <label class="check"><input type="checkbox" name="dep" [(ngModel)]="pickDeposit" />
            <span>Cauzione ricevuta <strong class="num">{{ r.depositAmount | currency: 'EUR' }}</strong><span class="field-hint">Viene restituita alla riconsegna, o trattenuta in parte in caso di guasti.</span></span>
          </label>
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-secondary" (click)="pickupFor.set(null)">Torna indietro</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving() || !pickBikeId">Consegna la bici</button>
          </div>
        </form>
      </app-modal>
    }

    <!-- ============ Riconsegna ============ -->
    @if (returnFor(); as r) {
      <app-modal title="Riconsegna bici" [subtitle]="(r.bikeLabel ?? '') + ' · ' + r.userId" (closed)="returnFor.set(null)">
        <form class="space-y-4" (ngSubmit)="confirmReturn(r)">
          <div>
            <label class="field-label" for="km">Km percorsi</label>
            <input id="km" class="field num" type="number" name="km" min="0" max="2000" required [(ngModel)]="retKm" />
            <span class="field-hint">Dal contachilometri o stimati. Servono per programmare la manutenzione.</span>
          </div>
          <label class="check"><input type="checkbox" name="damaged" [(ngModel)]="retDamaged" />
            <span>Danno o guasto<span class="field-hint">La bici va in manutenzione e non sarà noleggiabile finché non la rimetti in servizio.</span></span>
          </label>
          @if (retDamaged) {
            <div>
              <label class="field-label" for="notes">Cosa è successo</label>
              <textarea id="notes" class="field" rows="2" name="notes" [(ngModel)]="retNotes" placeholder="es. foratura posteriore, deragliatore piegato"></textarea>
            </div>
          }
          @if (!r.paid) {
            <label class="check"><input type="checkbox" name="paid" [(ngModel)]="retPaid" />
              <span>Noleggio incassato ora <strong class="num">{{ r.totalPrice | currency: 'EUR' }}</strong></span>
            </label>
          }
          @if (r.depositStatus === 'HELD') {
            <fieldset class="space-y-2">
              <legend class="field-label">Cauzione di {{ r.depositAmount | currency: 'EUR' }}</legend>
              <label class="check"><input type="radio" name="dep" value="RETURNED" [(ngModel)]="retDeposit" /> <span>Restituita per intero</span></label>
              <label class="check"><input type="radio" name="dep" value="RETAINED" [(ngModel)]="retDeposit" /> <span>Trattenuta in parte o per intero</span></label>
              @if (retDeposit === 'RETAINED') {
                <div>
                  <label class="field-label" for="kept">Importo trattenuto (€)</label>
                  <input id="kept" class="field num" type="number" name="kept" min="1" [max]="r.depositAmount" step="0.01" [(ngModel)]="retKept" />
                </div>
              }
            </fieldset>
          }
          <div class="flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-secondary" (click)="returnFor.set(null)">Torna indietro</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving() || retKm == null">Registra riconsegna</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class BikesComponent {
  private readonly bikesApi = inject(BikeService);
  private readonly ui = inject(UiService);
  protected readonly auth = inject(AuthService);

  readonly today = isoDay();
  readonly tabs: { key: Tab; label: string }[] = [
    { key: 'rentals', label: 'Noleggi' },
    { key: 'fleet', label: 'Flotta e manutenzione' },
    { key: 'rates', label: 'Tariffe' },
  ];
  readonly views: { key: RentalView; label: string }[] = [
    { key: 'today', label: 'Oggi' },
    { key: 'upcoming', label: 'Prossimi' },
    { key: 'history', label: 'Storico' },
  ];

  readonly tab = signal<Tab>('rentals');
  readonly view = signal<RentalView>('today');
  readonly rentals = signal<BikeRental[]>([]);
  readonly fleet = signal<Bike[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly saving = signal(false);

  readonly pickupFor = signal<BikeRental | null>(null);
  readonly returnFor = signal<BikeRental | null>(null);
  pickBikeId = '';
  pickPaid = true;
  pickDeposit = true;
  retKm: number | null = null;
  retDamaged = false;
  retNotes = '';
  retPaid = true;
  retDeposit: DepositStatus = 'RETURNED';
  retKept: number | null = null;

  readonly typeName = (t: string) => BIKE_TYPE[t] ?? t;
  readonly rentalMeta = (s: string) => statusMeta(RENTAL_STATUS, s);
  readonly depositMeta = (s: string) => statusMeta(DEPOSIT_STATUS, s);
  readonly isLate = (r: BikeRental) => r.status === 'PICKED_UP' && r.endDate < this.today;

  /** Oggi: da consegnare oggi, in corso, rientri in ritardo */
  private inView(r: BikeRental, v: RentalView): boolean {
    switch (v) {
      case 'today': return (r.status === 'BOOKED' && r.startDate <= this.today && r.endDate >= this.today) || r.status === 'PICKED_UP';
      case 'upcoming': return r.status === 'BOOKED' && r.startDate > this.today;
      default: return r.status === 'RETURNED' || r.status === 'CANCELLED' || (r.status === 'BOOKED' && r.endDate < this.today);
    }
  }

  readonly viewCount = computed(() => Object.fromEntries(
    this.views.map((v) => [v.key, this.rentals().filter((r) => this.inView(r, v.key)).length])) as Record<RentalView, number>);

  readonly visible = computed(() => {
    const v = this.view();
    const list = this.rentals().filter((r) => this.inView(r, v));
    return v === 'history'
      ? list.sort((a, b) => b.startDate.localeCompare(a.startDate))
      // Oggi: prima i ritardi, poi le consegne, poi quelle in corso
      : list.sort((a, b) => Number(this.isLate(b)) - Number(this.isLate(a)) || a.status.localeCompare(b.status) || a.startDate.localeCompare(b.startDate));
  });

  readonly summary = computed(() => {
    const r = this.rentals();
    const f = this.fleet();
    return [
      { label: 'Da consegnare oggi', value: r.filter((x) => x.status === 'BOOKED' && x.startDate <= this.today && x.endDate >= this.today).length, alert: false },
      { label: 'In uso ora', value: r.filter((x) => x.status === 'PICKED_UP').length, alert: false },
      { label: 'Rientri in ritardo', value: r.filter((x) => this.isLate(x)).length, alert: true },
      { label: 'Bici in manutenzione', value: f.filter((b) => b.status === 'MAINTENANCE').length, alert: true },
    ];
  });

  readonly emptyText = computed(() => ({
    today: 'Oggi non ci sono bici da consegnare né in giro.',
    upcoming: 'Nessun noleggio prenotato per i prossimi giorni.',
    history: 'Nessun noleggio concluso.',
  })[this.view()]);

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({ rentals: this.bikesApi.rentals(), fleet: this.bikesApi.bikes() }).subscribe({
      next: ({ rentals, fleet }) => {
        this.rentals.set(rentals);
        this.fleet.set(fleet);
        this.loading.set(false);
        if (this.viewCount().today === 0 && this.viewCount().upcoming > 0) this.view.set('upcoming');
      },
      error: (err) => {
        this.error.set(err?.status === 403 ? 'Il tuo ruolo non può vedere i noleggi.' : 'Non è stato possibile caricare i noleggi.');
        this.loading.set(false);
      },
    });
  }

  freeBikes(r: BikeRental): Bike[] {
    return this.fleet().filter((b) => b.type === r.type && b.status === 'AVAILABLE');
  }

  openPickup(r: BikeRental): void {
    this.pickBikeId = this.freeBikes(r)[0]?.id ?? '';
    this.pickPaid = true;
    this.pickDeposit = true;
    this.pickupFor.set(r);
  }

  openReturn(r: BikeRental): void {
    this.retKm = null;
    this.retDamaged = false;
    this.retNotes = '';
    this.retPaid = true;
    this.retDeposit = 'RETURNED';
    this.retKept = null;
    this.returnFor.set(r);
  }

  confirmPickup(r: BikeRental): void {
    if (!this.pickBikeId) return;
    this.saving.set(true);
    this.bikesApi.pickup(r.id, this.pickBikeId, this.pickPaid, this.pickDeposit).subscribe({
      next: (u) => this.done(`${u.bikeLabel} consegnata a ${u.userId}.`, () => this.pickupFor.set(null)),
      error: (e) => this.fail(e),
    });
  }

  confirmReturn(r: BikeRental): void {
    if (this.retKm == null) return;
    this.saving.set(true);
    this.bikesApi.giveBack(r.id, {
      kmDriven: Number(this.retKm),
      damaged: this.retDamaged,
      notes: this.retDamaged ? this.retNotes : null,
      paid: r.paid || this.retPaid,
      depositOutcome: r.depositStatus === 'HELD' ? this.retDeposit : 'NOT_RECEIVED',
      depositRetained: this.retDeposit === 'RETAINED' ? Number(this.retKept) : null,
    }).subscribe({
      next: () => {
        const bike = r.bikeLabel ?? 'La bici';
        this.done(this.retDamaged ? `${bike} riconsegnata e messa in manutenzione.` : `${bike} riconsegnata.`, () => this.returnFor.set(null));
      },
      error: (e) => this.fail(e),
    });
  }

  async cancel(r: BikeRental): Promise<void> {
    const ok = await this.ui.confirm('Annullare il noleggio?',
      `${this.typeName(r.type)} per ${r.userId}, ${r.days === 1 ? '1 giorno' : r.days + ' giorni'}. La bici torna disponibile per quei giorni.`,
      'Annulla noleggio', true);
    if (!ok) return;
    this.bikesApi.cancel(r.id).subscribe({
      next: () => this.done('Noleggio annullato.'),
      error: (e) => this.fail(e),
    });
  }

  private done(msg: string, close?: () => void): void {
    this.saving.set(false);
    close?.();
    this.ui.showSuccess(msg);
    this.load();
  }

  private fail(err: { status?: number; error?: { message?: string } }): void {
    this.saving.set(false);
    this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Operazione non riuscita. Riprova.');
  }
}
