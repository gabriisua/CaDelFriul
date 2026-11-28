import { Component, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BikeService } from '../../core/services/bike.service';
import { UiService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { BikeRate } from '../../core/models/bike.model';

@Component({
  selector: 'app-bike-rates',
  standalone: true,
  imports: [CurrencyPipe, FormsModule],
  template: `
    <div class="space-y-4">
      <p class="text-sm text-brand-muted">
        Prezzi per giorno di noleggio e cauzione da lasciare al ritiro. Si pagano in struttura.
        Le modifiche valgono per i nuovi noleggi: quelli già prenotati mantengono il prezzo di allora.
      </p>
      <div class="grid gap-4 md:grid-cols-2">
        @for (r of rates(); track r.type) {
          <form class="rounded-2xl border border-brand-border bg-brand-surface p-6 space-y-4" (ngSubmit)="save(r)">
            <div class="flex items-baseline justify-between gap-3">
              <h2 class="text-lg font-semibold">{{ r.displayName }}</h2>
              <span class="text-sm text-brand-muted">{{ r.fleetSize === 1 ? '1 bici' : r.fleetSize + ' bici' }} noleggiabili</span>
            </div>
            @if (auth.isSuperAdmin()) {
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="field-label" [for]="'p' + r.type">Prezzo al giorno (€)</label>
                  <input class="field num" type="number" min="0" step="0.5" required [id]="'p' + r.type" [name]="'p' + r.type" [(ngModel)]="r.pricePerDay" />
                </div>
                <div>
                  <label class="field-label" [for]="'d' + r.type">Cauzione (€)</label>
                  <input class="field num" type="number" min="0" step="5" required [id]="'d' + r.type" [name]="'d' + r.type" [(ngModel)]="r.depositAmount" />
                </div>
              </div>
              <div>
                <label class="field-label" [for]="'n' + r.type">Nome mostrato sul sito</label>
                <input class="field" required [id]="'n' + r.type" [name]="'n' + r.type" [(ngModel)]="r.displayName" />
              </div>
              <div>
                <label class="field-label" [for]="'t' + r.type">Descrizione</label>
                <textarea class="field" rows="3" [id]="'t' + r.type" [name]="'t' + r.type" [(ngModel)]="r.description"></textarea>
              </div>
              <div class="flex justify-end">
                <button type="submit" class="btn btn-primary" [disabled]="saving() === r.type">Salva tariffa</button>
              </div>
            } @else {
              <dl class="grid grid-cols-2 gap-3 text-sm">
                <div><dt class="text-brand-muted">Al giorno</dt><dd class="text-xl font-semibold num">{{ r.pricePerDay | currency: 'EUR' }}</dd></div>
                <div><dt class="text-brand-muted">Cauzione</dt><dd class="text-xl font-semibold num">{{ r.depositAmount | currency: 'EUR' }}</dd></div>
              </dl>
              <p class="text-sm text-brand-muted">{{ r.description }}</p>
            }
          </form>
        }
      </div>
    </div>
  `,
})
export class BikeRatesComponent {
  private readonly api = inject(BikeService);
  private readonly ui = inject(UiService);
  protected readonly auth = inject(AuthService);
  readonly rates = signal<BikeRate[]>([]);
  readonly saving = signal<string | null>(null);

  constructor() {
    this.api.rates().subscribe({
      next: (r) => this.rates.set(r),
      error: () => this.ui.showError('Non è stato possibile caricare le tariffe.'),
    });
  }

  save(r: BikeRate): void {
    this.saving.set(r.type);
    this.api.updateRate(r.type, {
      displayName: r.displayName, description: r.description, imageUrl: r.imageUrl,
      pricePerDay: Number(r.pricePerDay), depositAmount: Number(r.depositAmount),
    }).subscribe({
      next: (u) => {
        this.saving.set(null);
        this.rates.update((list) => list.map((x) => (x.type === u.type ? u : x)));
        this.ui.showSuccess(`Tariffa ${u.displayName} salvata.`);
      },
      error: (e) => {
        this.saving.set(null);
        this.ui.showError(e?.error?.message && e.status !== 500 ? e.error.message : 'Salvataggio non riuscito.');
      },
    });
  }
}
