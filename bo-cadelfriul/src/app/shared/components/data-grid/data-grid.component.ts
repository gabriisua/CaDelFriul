import { Component, Input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { environment } from '../../../environments/environment';
import { StatusMeta, statusMeta } from '../../labels';

export interface GridColumn {
  header: string;
  field: string;
  type?: 'text' | 'date' | 'currency' | 'status' | 'number' | 'boolean' | 'image';
  /** Etichette e toni per le colonne di tipo 'status' */
  statusMap?: Record<string, StatusMeta>;
  /** Valore calcolato al posto di row[field] */
  value?: (row: any) => unknown;
  /** Testo secondario sotto il valore (es. email sotto il nome) */
  sub?: (row: any) => string | null | undefined;
  align?: 'left' | 'right';
}

export interface GridAction {
  label: string;
  icon: string;
  action: (row: any) => void;
  /** Azione distruttiva: stile rosso tenue */
  danger?: boolean;
}

@Component({
  selector: 'app-data-grid',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    <div class="bg-brand-surface rounded-xl border border-brand-border overflow-x-auto">
      <table class="min-w-full text-sm">
        <thead>
          <tr class="border-b border-brand-border">
            @for (col of columns; track col.field) {
              <th scope="col" class="px-5 py-3 text-xs font-semibold text-brand-muted whitespace-nowrap"
                [class.text-right]="col.align === 'right' || col.type === 'currency' || col.type === 'number'"
                [class.text-left]="!(col.align === 'right' || col.type === 'currency' || col.type === 'number')">
                {{ col.header }}
              </th>
            }
            @if (actions.length > 0) {
              <th scope="col" class="px-5 py-3"><span class="sr-only">Azioni</span></th>
            }
          </tr>
        </thead>
        <tbody class="divide-y divide-brand-border">
          @for (row of data; track row.id) {
            <tr class="hover:bg-brand-bg/60 transition-colors">
              @for (col of columns; track col.field) {
                @let v = col.value ? col.value(row) : row[col.field];
                <td class="px-5 py-3 whitespace-nowrap align-middle"
                  [class.text-right]="col.align === 'right' || col.type === 'currency' || col.type === 'number'">
                  @switch (col.type) {
                    @case ('date') { <span class="num">{{ $any(v) | date: 'd MMM yyyy, HH:mm' }}</span> }
                    @case ('currency') { <span class="num font-medium">{{ $any(v) | currency: 'EUR' }}</span> }
                    @case ('number') { <span class="num">{{ v }}</span> }
                    @case ('status') {
                      @let m = meta(col, v);
                      <span class="pill" [class]="'pill ' + m.tone">{{ m.label }}</span>
                    }
                    @case ('boolean') {
                      @if (v) { <span class="pill success">Sì</span> } @else { <span class="pill">No</span> }
                    }
                    @case ('image') {
                      @if (v && $any(v).length > 0) {
                        <img [src]="getImageUrl(v)" alt="" class="h-10 w-10 rounded-lg object-cover" loading="lazy" />
                      } @else {
                        <div class="h-10 w-10 rounded-lg bg-brand-secondary/60" title="Nessuna immagine"></div>
                      }
                    }
                    @default {
                      <span class="block" [class.font-medium]="!!col.sub">{{ v }}</span>
                      @if (col.sub && col.sub(row); as s) { <span class="block text-xs text-brand-muted">{{ s }}</span> }
                    }
                  }
                </td>
              }
              @if (actions.length > 0) {
                <td class="px-5 py-3 whitespace-nowrap text-right">
                  @for (act of actions; track act.label) {
                    <button type="button" (click)="act.action(row)"
                      class="ml-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors"
                      [class]="act.danger
                        ? 'ml-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors text-brand-destructive hover:bg-[var(--state-danger-bg)]'
                        : 'ml-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors text-brand-text border border-brand-border hover:bg-brand-bg'">
                      {{ act.label }}
                    </button>
                  }
                </td>
              }
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class DataGridComponent {
  @Input() data: any[] = [];
  @Input() columns: GridColumn[] = [];
  @Input() actions: GridAction[] = [];

  environment = environment;

  meta(col: GridColumn, value: unknown): StatusMeta {
    return col.statusMap ? statusMeta(col.statusMap, value as string) : { label: String(value ?? ''), tone: 'neutral' };
  }

  getImageUrl(value: any): string {
    if (!value) return '';
    const imgPath = Array.isArray(value) ? value[0] : value;
    if (!imgPath) return '';
    if (/^https?:\/\//.test(imgPath)) return imgPath; // foto esterne (es. segnaposto)
    if (imgPath.startsWith('/api/')) return this.environment.apiUrl + imgPath;
    return this.environment.apiUrl + '/api/products/images/' + imgPath;
  }
}
