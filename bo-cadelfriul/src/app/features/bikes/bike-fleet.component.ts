import { Component, computed, inject, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { BikeService } from '../../core/services/bike.service';
import { UiService } from '../../core/services/ui.service';
import { AuthService } from '../../core/services/auth.service';
import { Bike, BikeRequest, BikeType, MaintenanceAction, MaintenanceEntry } from '../../core/models/bike.model';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { BIKE_STATUS, BIKE_TYPE, statusMeta } from '../../shared/labels';

const LOG_LABEL: Record<string, string> = {
  OUT_OF_SERVICE: 'Fuori servizio',
  DAMAGE: 'Danno',
  SERVICE_COMPLETED: 'Manutenzione completata',
  RETIRED: 'Dismessa',
  NOTE: 'Nota',
};

@Component({
  selector: 'app-bike-fleet',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule, ModalComponent],
  template: `
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-brand-muted">
          Alla riconsegna, una bici che supera la soglia di km o di giorni dall'ultimo intervento va in manutenzione da sola
          e torna noleggiabile solo quando la rimetti in servizio.
        </p>
        @if (auth.isSuperAdmin()) {
          <button type="button" class="btn btn-primary" (click)="openEdit(null)">Nuova bici</button>
        }
      </div>

      @if (loading()) {
        <div class="h-40 rounded-xl bg-brand-surface border border-brand-border animate-pulse"></div>
      } @else if (bikes().length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">Nessuna bici in flotta.</p>
        </div>
      } @else {
        <div class="bg-brand-surface rounded-xl border border-brand-border overflow-x-auto">
          <table class="min-w-full text-sm">
            <thead>
              <tr class="border-b border-brand-border text-xs text-brand-muted">
                <th scope="col" class="px-5 py-3 text-left font-semibold">Bici</th>
                <th scope="col" class="px-5 py-3 text-left font-semibold">Stato</th>
                <th scope="col" class="px-5 py-3 text-right font-semibold">Km totali</th>
                <th scope="col" class="px-5 py-3 text-left font-semibold">Dall'ultimo intervento</th>
                <th scope="col" class="px-5 py-3"><span class="sr-only">Azioni</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-brand-border">
              @for (b of sorted(); track b.id) {
                @let m = statusOf(b.status);
                <tr [class.text-brand-muted]="b.status === 'RETIRED'">
                  <td class="px-5 py-3 whitespace-nowrap">
                    <span class="block font-medium">{{ b.label }}</span>
                    <span class="block text-xs text-brand-muted">{{ typeName(b.type) }}{{ b.size ? ' · taglia ' + b.size : '' }} · {{ b.frameNumber }}</span>
                  </td>
                  <td class="px-5 py-3 whitespace-nowrap"><span [class]="'pill ' + m.tone">{{ m.label }}</span></td>
                  <td class="px-5 py-3 whitespace-nowrap text-right num">{{ b.totalKm }}</td>
                  <td class="px-5 py-3 whitespace-nowrap">
                    <div class="w-44">
                      <div class="h-1.5 rounded-full bg-brand-bg overflow-hidden" role="img"
                        [attr.aria-label]="b.kmSinceService + ' km su ' + b.serviceIntervalKm">
                        <div class="h-full rounded-full"
                          [class]="wear(b) >= 1 ? 'h-full rounded-full bg-[var(--state-danger-fg)]' : wear(b) >= 0.8 ? 'h-full rounded-full bg-brand-primary' : 'h-full rounded-full bg-[var(--state-success-fg)]'"
                          [style.width.%]="Math.min(100, wear(b) * 100)"></div>
                      </div>
                      <span class="block text-xs mt-1 num" [class.text-[var(--state-danger-fg)]]="b.serviceDue" [class.text-brand-muted]="!b.serviceDue">
                        {{ b.kmSinceService }}/{{ b.serviceIntervalKm }} km · {{ b.daysSinceService }}/{{ b.serviceIntervalDays }} gg
                      </span>
                    </div>
                  </td>
                  <td class="px-5 py-3 whitespace-nowrap text-right">
                    @if (b.status === 'MAINTENANCE') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="openAction(b, 'COMPLETE')">Rimetti in servizio</button>
                    } @else if (b.status === 'AVAILABLE') {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="openAction(b, 'OUT_OF_SERVICE')">Fuori servizio</button>
                    }
                    <button type="button" class="btn btn-secondary btn-sm ml-1" (click)="openLogs(b)">Registro</button>
                    @if (auth.isSuperAdmin() && b.status !== 'RETIRED') {
                      <button type="button" class="btn btn-secondary btn-sm ml-1" (click)="openEdit(b)">Modifica</button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </div>

    <!-- Azione di manutenzione -->
    @if (actionFor(); as a) {
      <app-modal [title]="actionTitle(a.action)" [subtitle]="a.bike.label + ' · ' + a.bike.frameNumber" (closed)="actionFor.set(null)">
        <form class="space-y-4" (ngSubmit)="confirmAction(a.bike, a.action)">
          <div>
            <label class="field-label" for="desc">{{ a.action === 'COMPLETE' ? 'Intervento eseguito' : 'Motivo' }}</label>
            <textarea id="desc" class="field" rows="2" name="desc" [(ngModel)]="actDesc"
              [placeholder]="a.action === 'COMPLETE' ? 'es. tagliando, cambio pastiglie, camera d\\'aria' : 'es. rumore ai freni, batteria da controllare'"></textarea>
          </div>
          @if (a.action === 'COMPLETE') {
            <div>
              <label class="field-label" for="cost">Costo (€, facoltativo)</label>
              <input id="cost" class="field num" type="number" min="0" step="0.01" name="cost" [(ngModel)]="actCost" />
              <span class="field-hint">I contatori di km e giorni ripartono da zero.</span>
            </div>
          }
          <div class="flex flex-wrap justify-between gap-2 pt-2">
            @if (a.action === 'OUT_OF_SERVICE' || a.action === 'COMPLETE') {
              <button type="button" class="btn btn-danger" (click)="confirmAction(a.bike, 'RETIRE')">Dismetti la bici</button>
            } @else { <span></span> }
            <div class="flex gap-2">
              <button type="button" class="btn btn-secondary" (click)="actionFor.set(null)">Torna indietro</button>
              <button type="submit" class="btn btn-primary" [disabled]="saving()">{{ actionTitle(a.action) }}</button>
            </div>
          </div>
        </form>
      </app-modal>
    }

    <!-- Registro -->
    @if (logsFor(); as b) {
      <app-modal title="Registro interventi" [subtitle]="b.label + ' · ' + b.totalKm + ' km totali'" (closed)="logsFor.set(null)">
        <form class="flex gap-2 mb-4" (ngSubmit)="addNote(b)">
          <label class="sr-only" for="note">Aggiungi una nota</label>
          <input id="note" class="field" name="note" [(ngModel)]="noteText" placeholder="Aggiungi una nota" />
          <button type="submit" class="btn btn-secondary" [disabled]="!noteText.trim() || saving()">Aggiungi</button>
        </form>
        @if (logs().length === 0) {
          <p class="text-sm text-brand-muted">Nessun intervento registrato.</p>
        } @else {
          <ol class="space-y-3">
            @for (l of logs(); track l.id) {
              <li class="text-sm border-b border-brand-border pb-3 last:border-0">
                <p class="flex justify-between gap-3">
                  <span class="font-semibold">{{ logLabel(l.type) }}</span>
                  <span class="text-xs text-brand-muted num">{{ l.createdAt | date: 'd MMM yyyy, HH:mm' }}</span>
                </p>
                @if (l.description) { <p class="mt-0.5">{{ l.description }}</p> }
                <p class="text-xs text-brand-muted mt-0.5">
                  {{ l.kmAtEvent }} km · {{ l.recordedBy === 'sistema' ? 'automatico' : l.recordedBy }}{{ l.cost ? ' · ' + (l.cost | currency: 'EUR') : '' }}
                </p>
              </li>
            }
          </ol>
        }
      </app-modal>
    }

    <!-- Nuova / modifica bici -->
    @if (editing(); as e) {
      <app-modal [title]="e.id ? 'Modifica ' + e.form.label : 'Nuova bici'" (closed)="editing.set(null)">
        <form class="grid grid-cols-2 gap-4" (ngSubmit)="saveBike(e.id, e.form)">
          <div class="col-span-2 sm:col-span-1">
            <label class="field-label" for="label">Nome</label>
            <input id="label" class="field" name="label" required [(ngModel)]="e.form.label" placeholder="es. Gravel 04" />
          </div>
          <div class="col-span-2 sm:col-span-1">
            <label class="field-label" for="frame">Numero di telaio</label>
            <input id="frame" class="field" name="frame" required [(ngModel)]="e.form.frameNumber" />
          </div>
          <div>
            <label class="field-label" for="type">Tipo</label>
            <select id="type" class="field" name="type" [(ngModel)]="e.form.type">
              <option value="GRAVEL">Gravel</option>
              <option value="ELECTRIC">Elettrica</option>
            </select>
          </div>
          <div>
            <label class="field-label" for="size">Taglia</label>
            <select id="size" class="field" name="size" [(ngModel)]="e.form.size">
              <option [ngValue]="null">—</option>
              @for (s of ['XS', 'S', 'M', 'L', 'XL']; track s) { <option [value]="s">{{ s }}</option> }
            </select>
          </div>
          @if (!e.id) {
            <div class="col-span-2">
              <label class="field-label" for="km0">Km già percorsi</label>
              <input id="km0" class="field num" type="number" min="0" name="km0" [(ngModel)]="e.form.totalKm" />
            </div>
          }
          <div>
            <label class="field-label" for="ik">Manutenzione ogni (km)</label>
            <input id="ik" class="field num" type="number" min="50" name="ik" required [(ngModel)]="e.form.serviceIntervalKm" />
          </div>
          <div>
            <label class="field-label" for="id">…oppure ogni (giorni d'uso)</label>
            <input id="id" class="field num" type="number" min="1" name="id" required [(ngModel)]="e.form.serviceIntervalDays" />
          </div>
          <div class="col-span-2">
            <label class="field-label" for="bn">Note</label>
            <textarea id="bn" class="field" rows="2" name="bn" [(ngModel)]="e.form.notes"></textarea>
          </div>
          <div class="col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" class="btn btn-secondary" (click)="editing.set(null)">Torna indietro</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving() || !e.form.label || !e.form.frameNumber">Salva</button>
          </div>
        </form>
      </app-modal>
    }
  `,
})
export class BikeFleetComponent {
  private readonly api = inject(BikeService);
  private readonly ui = inject(UiService);
  protected readonly auth = inject(AuthService);
  readonly changed = output<void>();
  protected readonly Math = Math;

  readonly bikes = signal<Bike[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly actionFor = signal<{ bike: Bike; action: MaintenanceAction } | null>(null);
  readonly logsFor = signal<Bike | null>(null);
  readonly logs = signal<MaintenanceEntry[]>([]);
  readonly editing = signal<{ id: string | null; form: BikeRequest } | null>(null);
  actDesc = '';
  actCost: number | null = null;
  noteText = '';

  private readonly order = ['MAINTENANCE', 'IN_USE', 'AVAILABLE', 'RETIRED'];
  readonly sorted = computed(() => [...this.bikes()].sort((a, b) =>
    this.order.indexOf(a.status) - this.order.indexOf(b.status) || a.type.localeCompare(b.type) || a.label.localeCompare(b.label)));

  readonly typeName = (t: BikeType) => BIKE_TYPE[t] ?? t;
  readonly statusOf = (s: string) => statusMeta(BIKE_STATUS, s);
  readonly logLabel = (t: string) => LOG_LABEL[t] ?? t;
  readonly wear = (b: Bike) => Math.max(b.kmSinceService / b.serviceIntervalKm, b.daysSinceService / b.serviceIntervalDays);
  readonly actionTitle = (a: MaintenanceAction) =>
    ({ OUT_OF_SERVICE: 'Metti fuori servizio', COMPLETE: 'Rimetti in servizio', RETIRE: 'Dismetti', NOTE: 'Nota' })[a];

  constructor() {
    this.load();
  }

  load(): void {
    this.api.bikes().subscribe({
      next: (b) => { this.bikes.set(b); this.loading.set(false); },
      error: () => { this.loading.set(false); this.ui.showError('Non è stato possibile caricare la flotta.'); },
    });
  }

  openAction(bike: Bike, action: MaintenanceAction): void {
    this.actDesc = '';
    this.actCost = null;
    this.actionFor.set({ bike, action });
  }

  async confirmAction(bike: Bike, action: MaintenanceAction): Promise<void> {
    if (action === 'RETIRE') {
      const ok = await this.ui.confirm(`Dismettere ${bike.label}?`, 'Non conterà più nella flotta e non sarà più noleggiabile.', 'Dismetti', true);
      if (!ok) return;
    }
    this.saving.set(true);
    this.api.maintenance(bike.id, action, this.actDesc, action === 'COMPLETE' ? this.actCost : null).subscribe({
      next: (b) => {
        this.saving.set(false);
        this.actionFor.set(null);
        this.ui.showSuccess(`${b.label}: ${this.statusOf(b.status).label.toLowerCase()}.`);
        this.load();
        this.changed.emit();
      },
      error: (e) => this.fail(e),
    });
  }

  openLogs(bike: Bike): void {
    this.noteText = '';
    this.logs.set([]);
    this.logsFor.set(bike);
    this.api.logs(bike.id).subscribe((l) => this.logs.set(l));
  }

  addNote(bike: Bike): void {
    this.saving.set(true);
    this.api.maintenance(bike.id, 'NOTE', this.noteText).subscribe({
      next: () => {
        this.saving.set(false);
        this.noteText = '';
        this.api.logs(bike.id).subscribe((l) => this.logs.set(l));
      },
      error: (e) => this.fail(e),
    });
  }

  openEdit(bike: Bike | null): void {
    this.editing.set({
      id: bike?.id ?? null,
      form: bike
        ? { frameNumber: bike.frameNumber, label: bike.label, type: bike.type, size: bike.size, serviceIntervalKm: bike.serviceIntervalKm,
            serviceIntervalDays: bike.serviceIntervalDays, notes: bike.notes }
        : { frameNumber: '', label: '', type: 'ELECTRIC', size: 'M', totalKm: 0, serviceIntervalKm: 1000, serviceIntervalDays: 60, notes: null },
    });
  }

  saveBike(id: string | null, form: BikeRequest): void {
    this.saving.set(true);
    const req = id ? this.api.updateBike(id, form) : this.api.createBike(form);
    req.subscribe({
      next: (b) => {
        this.saving.set(false);
        this.editing.set(null);
        this.ui.showSuccess(id ? `${b.label} aggiornata.` : `${b.label} aggiunta alla flotta.`);
        this.load();
        this.changed.emit();
      },
      error: (e) => this.fail(e),
    });
  }

  private fail(err: { status?: number; error?: { message?: string } }): void {
    this.saving.set(false);
    this.ui.showError(err?.error?.message && err.status !== 500 ? err.error.message : 'Operazione non riuscita. Riprova.');
  }
}
