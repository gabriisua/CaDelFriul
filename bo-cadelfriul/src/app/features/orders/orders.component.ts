import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { OrderService } from '../../core/services/order.service';
import { Order } from '../../core/models/order.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { ORDER_STATUS, shortId } from '../../shared/labels';
import { customerName } from '../../shared/format';

type Filter = 'todo' | 'pending' | 'shipped' | 'done' | 'cancelled' | 'all';

const FILTERS: { key: Filter; label: string; statuses: string[] | null }[] = [
  { key: 'todo', label: 'Da preparare', statuses: ['PAID', 'PROCESSING'] },
  { key: 'pending', label: 'In attesa di pagamento', statuses: ['PENDING'] },
  { key: 'shipped', label: 'Spediti', statuses: ['SHIPPED'] },
  { key: 'done', label: 'Consegnati', statuses: ['DELIVERED'] },
  { key: 'cancelled', label: 'Annullati', statuses: ['CANCELLED'] },
  { key: 'all', label: 'Tutti', statuses: null },
];

@Component({
  selector: 'app-orders',
  standalone: true,
  imports: [DataGridComponent, FormsModule],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="text-3xl font-bold font-heading">Ordini</h1>
          <p class="text-sm text-brand-muted mt-1">Ordini del negozio online, dal più recente.</p>
        </div>
        <label class="relative w-full sm:w-72">
          <span class="sr-only">Cerca ordini</span>
          <input type="search" [ngModel]="query()" (ngModelChange)="query.set($event)" placeholder="Cerca per cliente o numero"
            class="w-full pl-3 pr-3 py-2 text-sm bg-brand-surface border border-brand-border rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-ring" />
        </label>
      </div>

      <div class="flex flex-wrap gap-2" role="tablist" aria-label="Filtra per stato">
        @for (f of filters; track f.key) {
          <button type="button" role="tab" [attr.aria-selected]="filter() === f.key" (click)="filter.set(f.key)"
            class="px-3 py-1.5 rounded-full text-sm border transition-colors"
            [class]="filter() === f.key
              ? 'px-3 py-1.5 rounded-full text-sm border transition-colors bg-brand-text text-white border-brand-text'
              : 'px-3 py-1.5 rounded-full text-sm border transition-colors bg-brand-surface border-brand-border hover:border-brand-text/40'">
            {{ f.label }} <span class="num opacity-70">{{ counts()[f.key] }}</span>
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
          <p class="font-medium">{{ query() ? 'Nessun ordine corrisponde alla ricerca.' : emptyText() }}</p>
        </div>
      } @else {
        <app-data-grid [data]="visible()" [columns]="columns" [actions]="actions" />
      }
    </div>
  `,
})
export class OrdersComponent {
  private readonly orderService = inject(OrderService);
  private readonly router = inject(Router);

  readonly filters = FILTERS;
  readonly orders = signal<Order[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly filter = signal<Filter>('todo');
  readonly query = signal('');

  readonly counts = computed(() => {
    const list = this.orders();
    return Object.fromEntries(FILTERS.map((f) => [f.key, f.statuses ? list.filter((o) => f.statuses!.includes(o.status)).length : list.length])) as Record<Filter, number>;
  });

  readonly visible = computed(() => {
    const f = FILTERS.find((x) => x.key === this.filter())!;
    const q = this.query().trim().toLowerCase();
    return this.orders()
      .filter((o) => !f.statuses || f.statuses.includes(o.status))
      .filter((o) => !q || [customerName(o.customer), o.customer?.email, o.id].some((s) => s?.toLowerCase().includes(q)))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });

  readonly emptyText = computed(() =>
    this.filter() === 'todo' ? 'Nessun ordine da preparare: tutto evaso.' : 'Nessun ordine in questo stato.');

  columns: GridColumn[] = [
    { header: 'Ordine', field: 'id', value: (o: Order) => '#' + shortId(o.id) },
    { header: 'Cliente', field: 'customer', value: (o: Order) => customerName(o.customer), sub: (o: Order) => o.customer?.email },
    { header: 'Data', field: 'createdAt', type: 'date' },
    { header: 'Articoli', field: 'items', type: 'number', value: (o: Order) => o.items?.reduce((n, i) => n + i.quantity, 0) ?? 0 },
    { header: 'Totale', field: 'totalAmount', type: 'currency' },
    { header: 'Stato', field: 'status', type: 'status', statusMap: ORDER_STATUS },
  ];

  actions: GridAction[] = [
    { label: 'Apri', icon: '', action: (order: Order) => this.router.navigate(['/orders', order.id]) },
  ];

  constructor() {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.orderService.getOrders().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
        // Se non c'è nulla da preparare, mostro tutti gli ordini invece di una lista vuota
        if (this.counts().todo === 0) this.filter.set('all');
      },
      error: (err) => {
        this.error.set(err?.status === 403 ? 'Il tuo ruolo non può vedere gli ordini.' : 'Non è stato possibile caricare gli ordini.');
        this.loading.set(false);
      },
    });
  }
}
