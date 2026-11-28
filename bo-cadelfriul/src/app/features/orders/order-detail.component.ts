import { Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AddressSummary, Order, OrderStatus } from '../../core/models/order.model';
import { OrderService } from '../../core/services/order.service';
import { UiService } from '../../core/services/ui.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { ORDER_STATUS, PAYMENT_STATUS, shortId, statusMeta } from '../../shared/labels';
import { customerName } from '../../shared/format';

/** Passaggi successivi proposti per ogni stato (il primo è l'azione principale). */
const NEXT: Record<string, OrderStatus[]> = {
  PENDING: [OrderStatus.CANCELLED], // il pagamento lo conferma Stripe, non il backoffice
  PAID: [OrderStatus.PROCESSING, OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
};

const ACTION_LABEL: Record<string, string> = {
  PAID: 'Segna come pagato',
  PROCESSING: 'Inizia preparazione',
  SHIPPED: 'Segna come spedito',
  DELIVERED: 'Segna come consegnato',
  CANCELLED: 'Annulla ordine',
};

@Component({
  selector: 'app-order-detail',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink, IconComponent],
  template: `
    <div class="max-w-6xl space-y-6">
      <a routerLink="/orders" class="inline-flex items-center gap-1 text-sm text-brand-muted hover:text-brand-text">
        <app-icon name="chevronLeft" [size]="16" /> Ordini
      </a>

      @if (loading()) {
        <div class="flex justify-center py-16" aria-label="Caricamento">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold"></div>
        </div>
      } @else if (error()) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">{{ error() }}</div>
      } @else if (order(); as o) {
        @let sm = statusOf(o.status);
        <header class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div class="flex flex-wrap items-center gap-3">
              <h1 class="text-3xl font-bold font-heading">Ordine #{{ code(o.id) }}</h1>
              <span [class]="'pill ' + sm.tone">{{ sm.label }}</span>
            </div>
            <p class="text-sm text-brand-muted mt-1">{{ customer() }} · {{ o.createdAt | date: "d MMMM yyyy 'alle' HH:mm" }}</p>
          </div>
          @if (nextSteps().length > 0) {
            <div class="flex flex-wrap gap-2">
              @for (s of nextSteps(); track s; let first = $first) {
                <button type="button" [disabled]="saving()" (click)="changeStatus(s)"
                  [class]="s === 'CANCELLED'
                    ? 'px-4 py-2 text-sm font-medium rounded-lg text-brand-destructive hover:bg-[var(--state-danger-bg)] disabled:opacity-50'
                    : first
                      ? 'px-4 py-2 text-sm font-semibold rounded-lg text-white bg-brand-text hover:bg-black disabled:opacity-50'
                      : 'px-4 py-2 text-sm font-medium rounded-lg border border-brand-border bg-brand-surface hover:bg-brand-bg disabled:opacity-50'">
                  {{ actionLabel(s) }}
                </button>
              }
            </div>
          }
        </header>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section class="lg:col-span-2 bg-brand-surface rounded-2xl border border-brand-border p-6" aria-labelledby="items-title">
            <h2 id="items-title" class="text-lg font-semibold mb-4">Articoli</h2>
            <div class="overflow-x-auto">
              <table class="min-w-full text-sm">
                <thead>
                  <tr class="border-b border-brand-border text-xs text-brand-muted">
                    <th scope="col" class="text-left font-semibold py-2">Prodotto</th>
                    <th scope="col" class="text-right font-semibold py-2">Q.tà</th>
                    <th scope="col" class="text-right font-semibold py-2">Prezzo</th>
                    <th scope="col" class="text-right font-semibold py-2">Totale</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-brand-border">
                  @for (item of o.items; track item.id) {
                    <tr>
                      <td class="py-3 font-medium">{{ item.productName }}</td>
                      <td class="py-3 text-right num">{{ item.quantity }}</td>
                      <td class="py-3 text-right num text-brand-muted">{{ item.priceAtPurchase | currency: 'EUR' }}</td>
                      <td class="py-3 text-right num font-semibold">{{ item.lineTotal | currency: 'EUR' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <dl class="mt-4 border-t border-brand-border pt-4 ml-auto w-full sm:w-72 space-y-2 text-sm">
              <div class="flex justify-between"><dt class="text-brand-muted">Subtotale</dt><dd class="num">{{ o.subtotal | currency: 'EUR' }}</dd></div>
              <div class="flex justify-between"><dt class="text-brand-muted">Spedizione</dt><dd class="num">{{ o.shippingCost ? (o.shippingCost | currency: 'EUR') : 'Gratuita' }}</dd></div>
              <div class="flex justify-between text-base font-semibold border-t border-brand-border pt-2"><dt>Totale</dt><dd class="num">{{ o.totalAmount | currency: 'EUR' }}</dd></div>
            </dl>
          </section>

          <div class="space-y-6">
            <section class="bg-brand-surface rounded-2xl border border-brand-border p-6 text-sm" aria-labelledby="cust-title">
              <h2 id="cust-title" class="text-lg font-semibold mb-3">Cliente</h2>
              <p class="font-medium">{{ customer() }}</p>
              @if (o.customer?.email) { <p class="mt-1 break-all">{{ o.customer?.email }}</p> }
              @if (o.customer?.phone) { <p class="mt-1 num">{{ o.customer?.phone }}</p> }
            </section>

            <section class="bg-brand-surface rounded-2xl border border-brand-border p-6 text-sm" aria-labelledby="ship-title">
              <h2 id="ship-title" class="text-lg font-semibold mb-3">Spedizione</h2>
              @if (o.shippingAddress; as a) {
                <address class="not-italic leading-relaxed">
                  {{ a.street }} {{ a.houseNumber }}<br />
                  {{ a.zipCode }} {{ a.city }} ({{ a.province }})<br />
                  {{ a.country }}
                </address>
                @if (a.additionalInfo) { <p class="mt-3 p-3 rounded-lg bg-brand-bg text-brand-muted">Note: {{ a.additionalInfo }}</p> }
              } @else {
                <p class="text-brand-muted">Nessun indirizzo di spedizione.</p>
              }
              <h3 class="font-semibold mt-5 mb-2">Fatturazione</h3>
              @if (sameAddress(o.shippingAddress, o.billingAddress)) {
                <p class="text-brand-muted">Uguale all'indirizzo di spedizione.</p>
              } @else if (o.billingAddress; as b) {
                <address class="not-italic leading-relaxed">
                  {{ b.street }} {{ b.houseNumber }}<br />
                  {{ b.zipCode }} {{ b.city }} ({{ b.province }})<br />
                  {{ b.country }}
                </address>
              } @else {
                <p class="text-brand-muted">Nessun indirizzo di fatturazione.</p>
              }
            </section>

            <section class="bg-brand-surface rounded-2xl border border-brand-border p-6 text-sm" aria-labelledby="pay-title">
              <h2 id="pay-title" class="text-lg font-semibold mb-3">Pagamento</h2>
              @let pm = paymentOf(o.paymentStatus);
              <div class="flex flex-wrap items-center justify-between gap-3">
                <span [class]="'pill ' + pm.tone">{{ pm.label || 'Non disponibile' }}</span>
                @if (o.paymentStatus === 'COMPLETED') {
                  <button type="button" class="btn btn-secondary btn-sm" [disabled]="saving()" (click)="refund()">Rimborsa</button>
                }
              </div>
              @if (o.stripeSessionId) {
                <p class="mt-3 text-xs text-brand-muted">Sessione Stripe</p>
                <p class="font-mono text-xs break-all">{{ o.stripeSessionId }}</p>
              }
            </section>
          </div>
        </div>
      }
    </div>
  `,
})
export class OrderDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly orderService = inject(OrderService);
  private readonly ui = inject(UiService);

  readonly order = signal<(Order & { stripeSessionId?: string }) | null>(null);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');

  readonly customer = computed(() => customerName(this.order()?.customer));
  readonly nextSteps = computed(() => NEXT[this.order()?.status ?? ''] ?? []);

  readonly code = shortId;
  readonly statusOf = (s: string) => statusMeta(ORDER_STATUS, s);
  readonly paymentOf = (s: string | undefined) => statusMeta(PAYMENT_STATUS, s);
  readonly actionLabel = (s: string) => ACTION_LABEL[s] ?? s;

  constructor() {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Ordine non valido.');
      this.loading.set(false);
      return;
    }
    this.orderService.getOrderById(id).subscribe({
      next: (o) => {
        this.order.set(o);
        this.loading.set(false);
      },
      error: (err) => {
        this.error.set(err?.status === 404 ? 'Ordine non trovato.' : 'Non è stato possibile caricare l\'ordine.');
        this.loading.set(false);
      },
    });
  }

  sameAddress(a?: AddressSummary | null, b?: AddressSummary | null): boolean {
    if (!a || !b) return false;
    return a.id === b.id || (a.street === b.street && a.houseNumber === b.houseNumber && a.zipCode === b.zipCode && a.city === b.city);
  }

  async refund(): Promise<void> {
    const o = this.order();
    if (!o) return;
    const shipped = o.status === OrderStatus.SHIPPED || o.status === OrderStatus.DELIVERED;
    const ok = await this.ui.confirm(`Rimborsare l'ordine #${shortId(o.id)}?`,
      `Rimborso totale di ${Number(o.totalAmount).toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })} su Stripe a ${this.customer()}. `
        + (shipped ? 'L\'ordine è già spedito: la merce non torna a magazzino.' : 'L\'ordine viene annullato e la merce torna a magazzino.'),
      'Rimborsa', true);
    if (!ok) return;
    this.saving.set(true);
    this.orderService.refund(o.id).subscribe({
      next: (u) => {
        this.order.set({ ...o, status: u.status, paymentStatus: u.paymentStatus });
        this.saving.set(false);
        this.ui.showSuccess('Rimborso eseguito.');
      },
      error: (err) => {
        this.saving.set(false);
        this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Rimborso non riuscito.');
      },
    });
  }

  async changeStatus(status: OrderStatus): Promise<void> {
    const o = this.order();
    if (!o) return;
    const label = statusMeta(ORDER_STATUS, status).label.toLowerCase();
    const ok = status === OrderStatus.CANCELLED
      ? await this.ui.confirm(`Annullare l'ordine #${shortId(o.id)}?`,
          `L'ordine di ${this.customer()} passerà ad "annullato" e la merce tornerà a magazzino. Per restituire i soldi usa "Rimborsa".`, 'Annulla ordine', true)
      : await this.ui.confirm(`Ordine #${shortId(o.id)}: ${label}?`, `Lo stato passerà a "${label}".`, this.actionLabel(status));
    if (!ok) return;

    this.saving.set(true);
    this.orderService.updateOrderStatus(o.id, status).subscribe({
      next: (updated) => {
        this.order.set({ ...o, status: updated.status, paymentStatus: updated.paymentStatus ?? o.paymentStatus });
        this.saving.set(false);
        this.ui.showSuccess(`Ordine #${shortId(o.id)}: ${statusMeta(ORDER_STATUS, updated.status).label.toLowerCase()}.`);
      },
      error: (err) => {
        this.saving.set(false);
        this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Cambio di stato non riuscito. Riprova.');
      },
    });
  }
}
