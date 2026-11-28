import { Component, inject, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { UiService, Toast } from '../../../core/services/ui.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-global-toast',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fixed bottom-6 right-4 sm:right-6 z-[9999] flex flex-col gap-3 pointer-events-none" aria-live="polite">
      @for (toast of toasts; track toast.id) {
        <div [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
          class="toast pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl w-[min(380px,calc(100vw-2rem))] shadow-[0_8px_24px_rgba(55,48,42,0.16)]"
          [class]="'toast pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl w-[min(380px,calc(100vw-2rem))] shadow-[0_8px_24px_rgba(55,48,42,0.16)] ' + toneClass(toast.type)">
          <app-icon [name]="toast.type === 'error' ? 'alert' : 'check'" class="mt-0.5" />
          <div class="flex-1 min-w-0">
            @if (toast.title) { <p class="font-semibold text-sm">{{ toast.title }}</p> }
            <p class="text-sm">{{ toast.message }}</p>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    @keyframes toast-in {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .toast { animation: toast-in 220ms cubic-bezier(0.16, 1, 0.3, 1); }
    @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
  `],
})
export class GlobalToastComponent {
  private readonly ui = inject(UiService);
  private readonly cdr = inject(ChangeDetectorRef);
  toasts: Toast[] = [];

  constructor() {
    this.ui.toasts$.subscribe((t) => {
      this.toasts = t;
      this.cdr.markForCheck();
    });
  }

  toneClass(type: Toast['type']): string {
    switch (type) {
      case 'error': return 'bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)] border border-[var(--state-danger-fg)]/20';
      case 'info': return 'bg-brand-surface text-brand-text border border-brand-border';
      default: return 'bg-brand-text text-white';
    }
  }
}
