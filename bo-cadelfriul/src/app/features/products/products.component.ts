import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductService } from '../../core/services/product.service';
import { Product, ProductRequest, Category } from '../../core/models/product.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { ProductEditDialogComponent } from './components/product-edit-dialog/product-edit-dialog.component';
import { CategoriesComponent } from './categories.component';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, DataGridComponent, ConfirmDialogComponent, ProductEditDialogComponent, CategoriesComponent],
  template: `
    <div class="max-w-6xl space-y-6">
      <div class="flex items-center gap-1 border-b border-brand-border" role="tablist" aria-label="Catalogo">
        <button type="button" role="tab" [attr.aria-selected]="activeTab === 'products'"
          (click)="activeTab = 'products'"
          [class]="activeTab === 'products' ? '-mb-px px-4 py-2 text-sm font-semibold text-brand-text border-b-2 border-brand-text' : '-mb-px px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-text border-b-2 border-transparent'"
        >
          Prodotti
        </button>
        <button type="button" role="tab" [attr.aria-selected]="activeTab === 'categories'"
          (click)="activeTab = 'categories'"
          [class]="activeTab === 'categories' ? '-mb-px px-4 py-2 text-sm font-semibold text-brand-text border-b-2 border-brand-text' : '-mb-px px-4 py-2 text-sm font-medium text-brand-muted hover:text-brand-text border-b-2 border-transparent'"
        >
          Categorie
        </button>
      </div>

      @if (activeTab === 'products') {
        <div class="flex items-center justify-between">
          <h1 class="text-3xl font-bold font-heading">Prodotti</h1>
          <button class="px-4 py-2 text-sm font-semibold text-white bg-brand-text hover:bg-black rounded-lg" (click)="openCreate()">Nuovo prodotto</button>
        </div>

        @if (loading) {
          <div class="flex justify-center items-center py-12">
            <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold" aria-label="Caricamento"></div>
          </div>
        } @else if (error) {
          <div class="bg-red-50 border border-red-200 rounded-lg p-4">
            <p class="text-red-700">{{ error }}</p>
          </div>
        } @else if (products.length === 0) {
          <div class="bg-white/80 rounded-xl shadow p-8 text-center">
            <p class="text-brand-muted">Nessun prodotto. Aggiungi il primo per metterlo in vendita.</p>
          </div>
        } @else {
          <app-data-grid [data]="products" [columns]="columns" [actions]="actions"></app-data-grid>
        }
      } @else {
        <app-categories></app-categories>
      }
    </div>

    <app-confirm-dialog
      [open]="showConfirmDialog"
      title="Eliminare il prodotto?"
      [message]="'Stai per eliminare ' + (productToDelete?.name ?? '') + '?'"
      (confirm)="onConfirmDelete()"
      (cancel)="showConfirmDialog = false">
    </app-confirm-dialog>

    <app-product-edit-dialog
      [open]="showEditDialog"
      [product]="productToEdit"
      [categories]="categories"
      (save)="onSaveProduct($event)"
      (cancel)="showEditDialog = false">
    </app-product-edit-dialog>
  `,
})
export class ProductsComponent implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly cdr = inject(ChangeDetectorRef);

  products: Product[] = [];
  categories: Category[] = [];
  loading = true;
  error = '';

  activeTab: 'products' | 'categories' = 'products';

  showConfirmDialog = false;
  showEditDialog = false;
  productToDelete: Product | null = null;
  productToEdit: Product | null = null;

  columns: GridColumn[] = [
    { header: 'Foto', field: 'imageUrls', type: 'image' },
    { header: 'Nome', field: 'name', type: 'text' },
    { header: 'Prezzo', field: 'price', type: 'currency' },
    { header: 'IVA', field: 'vatRate', type: 'number', value: (p: Product) => p.vatRate != null ? Number(p.vatRate) + '%' : '—' },
    { header: 'Magazzino', field: 'stockQuantity', type: 'number' },
    { header: 'Categoria', field: 'categoryName', type: 'text' },
    { header: 'In vendita', field: 'available', type: 'boolean' },
  ];

  actions: GridAction[] = [
    { label: 'Modifica', icon: 'edit', action: (row) => this.openEdit(row) },
    { label: 'Elimina', icon: 'delete', danger: true, action: (row) => this.openDelete(row) },
  ];

  ngOnInit(): void {
    this.loadData();
  }

  openCreate(): void {
    this.productToEdit = null;
    this.showEditDialog = true;
  }

  openEdit(product: Product): void {
    this.productToEdit = product;
    this.showEditDialog = true;
  }

  openDelete(product: Product): void {
    this.productToDelete = product;
    this.showConfirmDialog = true;
  }

  onConfirmDelete(): void {
    if (!this.productToDelete) return;
    this.productService.deleteProduct(this.productToDelete.id).subscribe({
      next: () => {
        console.log('Prodotto eliminato.');
        this.showConfirmDialog = false;
        this.productToDelete = null;
        this.loadProducts();
      },
      error: (err) => {
        console.error('Failed to delete product:', err);
        this.error = 'Eliminazione del prodotto non riuscita.';
        this.showConfirmDialog = false;
        this.cdr.detectChanges();
      },
    });
  }

  onSaveProduct(data: { productData: ProductRequest; imageFiles?: File[] }): void {
    if (this.productToEdit) {
      this.productService.updateProduct(this.productToEdit.id, data.productData).subscribe({
        next: (updatedProduct) => {
          console.log('Prodotto aggiornato:', updatedProduct);
          if (data.imageFiles && data.imageFiles.length > 0) {
            this.uploadImages(updatedProduct.id, data.imageFiles);
          } else {
            this.showEditDialog = false;
            this.productToEdit = null;
            this.loadProducts();
          }
        },
        error: (err) => {
          console.error('Failed to update product:', err);
          this.error = 'Salvataggio del prodotto non riuscito.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      this.productService.createProduct(data.productData).subscribe({
        next: (createdProduct) => {
          console.log('Prodotto creato:', createdProduct);
          if (data.imageFiles && data.imageFiles.length > 0) {
            this.uploadImages(createdProduct.id, data.imageFiles);
          } else {
            this.showEditDialog = false;
            this.loadProducts();
          }
        },
        error: (err) => {
          console.error('Failed to create product:', err);
          this.error = 'Creazione del prodotto non riuscita.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  private uploadImages(productId: string, files: File[]): void {
    const formData = new FormData();
    files.forEach(f => formData.append('files', f));
    this.productService.uploadImage(productId, formData).subscribe({
      next: () => {
        console.log('Foto caricate.');
        this.showEditDialog = false;
        this.productToEdit = null;
        this.loadProducts();
      },
      error: (err) => {
        console.error('Failed to upload images:', err);
        this.error = 'Caricamento delle foto non riuscito.';
        this.showEditDialog = false;
        this.cdr.detectChanges();
      },
    });
  }

  private loadData(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare i prodotti.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });

    this.productService.getCategories().subscribe({
      next: (categories) => {
        this.categories = categories;
        this.cdr.detectChanges();
      },
      error: () => {
        console.error('Non è stato possibile caricare le categorie');
      },
    });
  }

  private loadProducts(): void {
    this.productService.getProducts().subscribe({
      next: (products) => {
        this.products = products;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare i prodotti.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }
}
