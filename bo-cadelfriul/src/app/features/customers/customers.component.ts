import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CustomerService } from '../../core/services/customer.service';
import { Customer } from '../../core/models/customer.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { LogsDialogComponent } from '../../shared/components/logs-dialog/logs-dialog.component';
import { UiService } from '../../core/services/ui.service';

@Component({
  selector: 'app-customers',
  standalone: true,
  imports: [CommonModule, DataGridComponent, LogsDialogComponent],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-3xl font-bold font-heading">Clienti</h1>
      </div>

      @if (loading) {
        <div class="flex justify-center items-center py-12">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold" aria-label="Caricamento"></div>
        </div>
      } @else if (error) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">
          <p>{{ error }}</p>
        </div>
      } @else if (customers.length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">Nessun cliente registrato.</p>
        </div>
      } @else {
        <app-data-grid [data]="customers" [columns]="columns" [actions]="actions"></app-data-grid>
      }
    </div>

    <app-logs-dialog
      [open]="showLogsDialog"
      [title]="logsTitle"
      [logs]="selectedLogs"
      (close)="showLogsDialog = false">
    </app-logs-dialog>
  `,
})
export class CustomersComponent implements OnInit {
  private readonly customerService = inject(CustomerService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly ui = inject(UiService);

  customers: Customer[] = [];
  loading = true;
  error = '';

  showLogsDialog = false;
  selectedLogs: any[] = [];
  logsTitle = '';

  columns: GridColumn[] = [
    { header: 'Nome', field: 'fullName', type: 'text' },
    { header: 'Email', field: 'email', type: 'text' },
    { header: 'Account', field: 'active', type: 'boolean' },
  ];

  actions: GridAction[] = [
    { label: 'Attività', icon: 'logs', action: (row) => this.openLogs(row) },
    { label: 'Elimina', icon: 'delete', danger: true, action: (row) => this.openDelete(row) },
  ];

  ngOnInit(): void {
    this.loadCustomers();
  }

  async openDelete(customer: Customer): Promise<void> {
    if (await this.ui.confirm('Eliminare il cliente?', `${customer.firstName} ${customer.lastName} verrà eliminato insieme alle sue attività e allo storico ordini. Non si può annullare.`, 'Elimina cliente', true)) {
      this.customerService.deleteCustomer(customer.id).subscribe({
        next: () => {
          this.ui.showSuccess('Cliente eliminato.');
          this.loadCustomers();
        },
        error: () => {
          this.ui.showError('Eliminazione del cliente non riuscita.');
        },
      });
    }
  }

  openLogs(customer: Customer): void {
    this.customerService.getCustomerLogs(customer.id).subscribe({
      next: (logs) => {
        this.selectedLogs = logs;
        this.logsTitle = 'Attività · ' + customer.firstName + ' ' + customer.lastName;
        this.showLogsDialog = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.ui.showError('Non è stato possibile caricare le attività del cliente.');
      },
    });
  }

  private loadCustomers(): void {
    this.customerService.getCustomers().subscribe({
      next: (customers) => {
        this.customers = customers.map(c => ({
          ...c,
          fullName: `${c.firstName} ${c.lastName}`,
        }));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare i clienti.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }
}
