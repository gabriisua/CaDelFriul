import { Component, inject, ChangeDetectorRef, ChangeDetectionStrategy, ElementRef, HostListener, ViewChild } from '@angular/core';
import { UiService, ConfirmState } from '../../../core/services/ui.service';

@Component({
  selector: 'app-global-confirm',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state.isOpen) {
      <div class="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 px-4">
        <div class="bg-brand-surface rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.18)] w-full max-w-md p-6"
          role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-msg">
          <h2 id="confirm-title" class="text-lg font-semibold mb-2">{{ state.title }}</h2>
          <p id="confirm-msg" class="text-sm text-brand-muted leading-relaxed mb-6">{{ state.message }}</p>
          <div class="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button #cancelBtn type="button" (click)="onCancel()"
              class="px-4 py-2 text-sm font-medium rounded-lg border border-brand-border hover:bg-brand-bg">
              Torna indietro
            </button>
            <button type="button" (click)="onConfirm()"
              [class]="state.danger
                ? 'px-4 py-2 text-sm font-semibold rounded-lg text-white bg-brand-destructive hover:opacity-90'
                : 'px-4 py-2 text-sm font-semibold rounded-lg text-white bg-brand-text hover:bg-black'">
              {{ state.confirmLabel || 'Conferma' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class GlobalConfirmComponent {
  private readonly ui = inject(UiService);
  private readonly cdr = inject(ChangeDetectorRef);
  state: ConfirmState = { isOpen: false, title: '', message: '' };

  @ViewChild('cancelBtn') set cancelBtn(el: ElementRef<HTMLButtonElement> | undefined) {
    // Fuoco sull'azione sicura: un Invio distratto non conferma un annullamento
    el?.nativeElement.focus();
  }

  constructor() {
    this.ui.confirm$.subscribe((s) => {
      this.state = s;
      this.cdr.markForCheck();
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.state.isOpen) this.onCancel();
  }

  onConfirm(): void {
    this.ui.resolveConfirm(true);
  }

  onCancel(): void {
    this.ui.resolveConfirm(false);
  }
}
