import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StaffService } from '../../core/services/staff.service';
import { Staff, StaffRequest } from '../../core/models/staff.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { StaffEditDialogComponent } from './components/staff-edit-dialog/staff-edit-dialog.component';
import { LogsDialogComponent } from '../../shared/components/logs-dialog/logs-dialog.component';
import { StaffLog } from '../../core/models/staff.model';
import { UiService } from '../../core/services/ui.service';
import { StatusMeta } from '../../shared/labels';

const STAFF_ROLES: Record<string, StatusMeta> = {
  SUPER_ADMIN: { label: 'Amministratore', tone: 'gold' },
  RECEPTIONIST: { label: 'Reception', tone: 'info' },
};

@Component({
  selector: 'app-staff',
  standalone: true,
  imports: [CommonModule, DataGridComponent, StaffEditDialogComponent, LogsDialogComponent],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-3xl font-bold font-heading">Staff</h1>
        <button class="px-4 py-2 text-sm font-semibold text-white bg-brand-text hover:bg-black rounded-lg" (click)="openCreate()">Nuovo membro</button>
      </div>

      @if (loading) {
        <div class="flex justify-center items-center py-12">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold" aria-label="Caricamento"></div>
        </div>
      } @else if (error) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">
          <p>{{ error }}</p>
        </div>
      } @else if (staff.length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">Nessun membro dello staff.</p>
        </div>
      } @else {
        <app-data-grid [data]="staff" [columns]="columns" [actions]="actions"></app-data-grid>
      }
    </div>

    <app-staff-edit-dialog
      [open]="showEditDialog"
      [staffMember]="staffToEdit"
      (save)="onSaveStaff($event)"
      (cancel)="showEditDialog = false">
    </app-staff-edit-dialog>

    <app-logs-dialog
      [open]="showLogsDialog"
      [title]="logsTitle"
      [logs]="selectedLogs"
      (close)="showLogsDialog = false">
    </app-logs-dialog>
  `,
})
export class StaffComponent implements OnInit {
  private readonly staffService = inject(StaffService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly ui = inject(UiService);

  staff: Staff[] = [];
  loading = true;
  error = '';

  showEditDialog = false;
  showLogsDialog = false;
  staffToEdit: Staff | null = null;
  selectedLogs: StaffLog[] = [];
  logsTitle = '';

  columns: GridColumn[] = [
    { header: 'Nome', field: 'fullName', type: 'text' },
    { header: 'Email', field: 'email', type: 'text' },
    { header: 'Ruolo', field: 'role', type: 'status', statusMap: STAFF_ROLES },
  ];

  actions: GridAction[] = [
    { label: 'Modifica', icon: 'edit', action: (row) => this.openEdit(row) },
    { label: 'Attività', icon: 'logs', action: (row) => this.openLogs(row) },
    { label: 'Elimina', icon: 'delete', danger: true, action: (row) => this.openDelete(row) },
  ];

  ngOnInit(): void {
    this.loadStaff();
  }

  openCreate(): void {
    this.staffToEdit = null;
    this.showEditDialog = true;
  }

  openEdit(staffMember: Staff): void {
    this.staffToEdit = staffMember;
    this.showEditDialog = true;
  }

  async openDelete(staffMember: Staff): Promise<void> {
    if (await this.ui.confirm('Eliminare il membro dello staff?', `${staffMember.fullName} non potrà più accedere al backoffice.`, 'Elimina', true)) {
      this.staffService.deleteStaff(staffMember.id).subscribe({
        next: () => {
          this.ui.showSuccess('Membro dello staff eliminato.');
          this.loadStaff();
        },
        error: () => {
          this.ui.showError('Eliminazione non riuscita.');
        },
      });
    }
  }

  openLogs(staffMember: Staff): void {
    this.staffService.getStaffLogs(staffMember.id).subscribe({
      next: (logs) => {
        this.selectedLogs = logs;
        this.logsTitle = 'Attività · ' + staffMember.fullName;
        this.showLogsDialog = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.ui.showError('Non è stato possibile caricare le attività.');
      },
    });
  }

  onSaveStaff(data: StaffRequest): void {
    if (this.staffToEdit) {
      this.staffService.updateStaff(this.staffToEdit.id, data).subscribe({
        next: () => {
          this.ui.showSuccess('Membro dello staff aggiornato.');
          this.showEditDialog = false;
          this.staffToEdit = null;
          this.loadStaff();
        },
        error: () => {
          this.ui.showError('Salvataggio non riuscito.');
          this.showEditDialog = false;
        },
      });
    } else {
      this.staffService.createStaff(data).subscribe({
        next: () => {
          this.ui.showSuccess('Membro dello staff creato.');
          this.showEditDialog = false;
          this.loadStaff();
        },
        error: () => {
          this.ui.showError('Creazione non riuscita: controlla che l\'email non sia già usata.');
          this.showEditDialog = false;
        },
      });
    }
  }

  private loadStaff(): void {
    this.staffService.getStaff().subscribe({
      next: (staff) => {
        this.staff = staff;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare lo staff.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }
}
