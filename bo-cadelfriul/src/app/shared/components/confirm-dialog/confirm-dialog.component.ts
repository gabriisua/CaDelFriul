import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (open) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
        <div class="bg-brand-surface rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.18)] w-full max-w-md p-6" role="alertdialog" aria-modal="true">
          <h2 class="text-lg font-semibold mb-2">{{ title }}</h2>
          <p class="text-sm text-brand-muted mb-6">{{ message }} L'operazione non si può annullare.</p>
          <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button type="button"
              class="px-4 py-2 text-sm font-medium rounded-lg border border-brand-border hover:bg-brand-bg"
              (click)="cancel.emit()">
              Torna indietro
            </button>
            <button type="button"
              class="px-4 py-2 text-sm font-semibold rounded-lg text-white bg-brand-destructive hover:opacity-90"
              (click)="confirm.emit()">
              Elimina
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  @Input() open = false;
  @Input() title = 'Conferma';
  @Input() message = 'Confermi?';
  @Output() confirm = new EventEmitter<void>();
  @Output() cancel = new EventEmitter<void>();
}
