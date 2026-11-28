import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductService } from '../../core/services/product.service';
import { Category } from '../../core/models/product.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { CategoryEditDialogComponent } from './components/category-edit-dialog/category-edit-dialog.component';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, DataGridComponent, ConfirmDialogComponent, CategoryEditDialogComponent],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-3xl font-bold font-heading">Categorie</h1>
        <button class="px-4 py-2 text-sm font-medium text-brand-text bg-brand-primary hover:opacity-80 rounded-lg" (click)="openEditDialog(null)">Nuova categoria</button>
      </div>

      @if (loading) {
        <div class="flex justify-center items-center py-12">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold" aria-label="Caricamento"></div>
        </div>
      } @else if (error) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">
          <p>{{ error }}</p>
        </div>
      } @else if (categories.length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">Nessuna categoria. Creane una per organizzare i prodotti.</p>
        </div>
      } @else {
        <app-data-grid [data]="categories" [columns]="columns" [actions]="actions"></app-data-grid>
      }
    </div>

    <app-confirm-dialog
      [open]="showConfirmDialog"
      title="Eliminare la categoria?"
      [message]="'Stai per eliminare ' + (categoryToDelete?.name ?? '') + '?'"
      (confirm)="onConfirmDelete()"
      (cancel)="showConfirmDialog = false">
    </app-confirm-dialog>

    <app-category-edit-dialog
      [open]="showEditDialog"
      [category]="categoryToEdit"
      (save)="onSaveCategory($event)"
      (cancel)="showEditDialog = false">
    </app-category-edit-dialog>
  `,
})
export class CategoriesComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly cdr = inject(ChangeDetectorRef);

  categories: Category[] = [];
  loading = true;
  error = '';

  showConfirmDialog = false;
  showEditDialog = false;
  categoryToDelete: Category | null = null;
  categoryToEdit: Category | null = null;

  columns: GridColumn[] = [
    { header: 'ID', field: 'id', type: 'text' },
    { header: 'Nome', field: 'name', type: 'text' },
    { header: 'Descrizione', field: 'description', type: 'text' },
  ];

  actions: GridAction[] = [
    { label: 'Modifica', icon: 'edit', action: (row) => this.openEditDialog(row) },
    { label: 'Elimina', icon: 'delete', danger: true, action: (row) => this.openConfirmDialog(row) },
  ];

  ngOnInit(): void {
    this.loadCategories();
  }

  openEditDialog(category: Category | null): void {
    this.categoryToEdit = category;
    this.showEditDialog = true;
  }

  openConfirmDialog(category: Category): void {
    this.categoryToDelete = category;
    this.showConfirmDialog = true;
  }

  onConfirmDelete(): void {
    if (!this.categoryToDelete) return;
    this.productService.deleteCategory(this.categoryToDelete.id).subscribe({
      next: () => {
        this.showConfirmDialog = false;
        this.categoryToDelete = null;
        this.loadCategories();
      },
      error: () => {
        this.error = 'Eliminazione della categoria non riuscita.';
        this.showConfirmDialog = false;
        this.cdr.detectChanges();
      },
    });
  }

  onSaveCategory(data: Category): void {
    if (this.categoryToEdit) {
      this.productService.updateCategory(this.categoryToEdit.id, data).subscribe({
        next: () => {
          this.showEditDialog = false;
          this.categoryToEdit = null;
          this.loadCategories();
        },
        error: () => {
          this.error = 'Salvataggio della categoria non riuscito.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      this.productService.createCategory(data).subscribe({
        next: () => {
          this.showEditDialog = false;
          this.loadCategories();
        },
        error: () => {
          this.error = 'Creazione della categoria non riuscita.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  private loadCategories(): void {
    this.productService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare le categorie.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }
}
