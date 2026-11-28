import { Component, ElementRef, HostListener, afterNextRender, inject, input, output } from '@angular/core';
import { IconComponent } from '../icon/icon.component';

/** Finestra modale per i compiti di banco (consegna, riconsegna, manutenzione). Esc o il velo la chiudono. */
@Component({
  selector: 'app-modal',
  standalone: true,
  imports: [IconComponent],
  template: `
    <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 sm:px-4" (click)="closed.emit()">
      <div class="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-brand-surface rounded-t-2xl sm:rounded-2xl shadow-[0_16px_48px_rgba(0,0,0,0.18)]"
        role="dialog" aria-modal="true" [attr.aria-label]="title()" (click)="$event.stopPropagation()">
        <div class="flex items-start justify-between gap-4 px-6 pt-5 pb-3">
          <div>
            <h2 class="text-lg font-semibold">{{ title() }}</h2>
            @if (subtitle()) { <p class="text-sm text-brand-muted mt-0.5">{{ subtitle() }}</p> }
          </div>
          <button type="button" (click)="closed.emit()" aria-label="Chiudi"
            class="-mr-2 p-2 rounded-lg text-brand-muted hover:text-brand-text hover:bg-brand-bg">
            <app-icon name="x" />
          </button>
        </div>
        <div class="px-6 pb-6">
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class ModalComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly closed = output<void>();
  private readonly host = inject(ElementRef<HTMLElement>);

  constructor() {
    afterNextRender(() => {
      const first = this.host.nativeElement.querySelector('input, select, textarea, button:not([aria-label="Chiudi"])') as HTMLElement | null;
      first?.focus();
    });
  }

  @HostListener('document:keydown.escape')
  onEsc(): void {
    this.closed.emit();
  }
}
