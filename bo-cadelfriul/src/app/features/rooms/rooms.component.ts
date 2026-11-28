import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomService } from '../../core/services/room.service';
import { Room, RoomRequest } from '../../core/models/room.model';
import { DataGridComponent, GridColumn, GridAction } from '../../shared/components/data-grid/data-grid.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { RoomEditDialogComponent } from './components/room-edit-dialog/room-edit-dialog.component';

@Component({
  selector: 'app-rooms',
  standalone: true,
  imports: [CommonModule, DataGridComponent, ConfirmDialogComponent, RoomEditDialogComponent],
  template: `
    <div class="max-w-6xl space-y-5">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <h1 class="text-3xl font-bold font-heading">Camere</h1>
        <button class="px-4 py-2 text-sm font-semibold text-white bg-brand-text hover:bg-black rounded-lg" (click)="openCreate()">Nuova camera</button>
      </div>

      @if (loading) {
        <div class="flex justify-center items-center py-12">
          <div class="animate-spin rounded-full h-8 w-8 border-2 border-brand-secondary border-t-brand-gold" aria-label="Caricamento"></div>
        </div>
      } @else if (error) {
        <div class="rounded-xl p-4 bg-[var(--state-danger-bg)] text-[var(--state-danger-fg)]" role="alert">
          <p>{{ error }}</p>
        </div>
      } @else if (rooms.length === 0) {
        <div class="rounded-xl border border-dashed border-brand-border p-10 text-center">
          <p class="font-medium">Nessuna camera. Aggiungi la prima per renderla prenotabile.</p>
        </div>
      } @else {
        <app-data-grid [data]="rooms" [columns]="columns" [actions]="actions"></app-data-grid>
      }
    </div>

    <app-confirm-dialog
      [open]="showConfirmDialog"
      title="Eliminare la camera?"
      [message]="'Stai per eliminare ' + (roomToDelete?.name ?? '') + '?'"
      (confirm)="onConfirmDelete()"
      (cancel)="showConfirmDialog = false">
    </app-confirm-dialog>

    <app-room-edit-dialog
      [open]="showEditDialog"
      [room]="roomToEdit"
      (save)="onSaveRoom($event)"
      (cancel)="showEditDialog = false">
    </app-room-edit-dialog>
  `,
})
export class RoomsComponent implements OnInit {
  private readonly roomService = inject(RoomService);
  private readonly cdr = inject(ChangeDetectorRef);

  rooms: Room[] = [];
  loading = true;
  error = '';

  showConfirmDialog = false;
  showEditDialog = false;
  roomToDelete: Room | null = null;
  roomToEdit: Room | null = null;

  columns: GridColumn[] = [
    { header: 'Foto', field: 'coverImage', type: 'image' },
    { header: 'Nome', field: 'name', type: 'text' },
    { header: 'Prezzo a notte', field: 'pricePerNight', type: 'currency' },
    { header: 'Ospiti', field: 'capacity', type: 'number' },
  ];

  actions: GridAction[] = [
    { label: 'Modifica', icon: 'edit', action: (row) => this.openEdit(row) },
    { label: 'Elimina', icon: 'delete', danger: true, action: (row) => this.openDelete(row) },
  ];

  ngOnInit(): void {
    this.loadRooms();
  }

  openCreate(): void {
    this.roomToEdit = null;
    this.showEditDialog = true;
  }

  openEdit(room: Room): void {
    this.roomToEdit = room;
    this.showEditDialog = true;
  }

  openDelete(room: Room): void {
    this.roomToDelete = room;
    this.showConfirmDialog = true;
  }

  onConfirmDelete(): void {
    if (!this.roomToDelete) return;
    this.roomService.deleteRoom(this.roomToDelete.id).subscribe({
      next: () => {
        console.log('Camera eliminata.');
        this.showConfirmDialog = false;
        this.roomToDelete = null;
        this.loadRooms();
      },
      error: (err) => {
        console.error('Failed to delete room:', err);
        this.error = 'Eliminazione della camera non riuscita.';
        this.showConfirmDialog = false;
        this.cdr.detectChanges();
      },
    });
  }

  onSaveRoom(data: { roomData: RoomRequest; imageFiles?: File[] }): void {
    if (this.roomToEdit) {
      this.roomService.updateRoom(this.roomToEdit.id, data.roomData).subscribe({
        next: (updatedRoom) => {
          console.log('Camera aggiornata:', updatedRoom);
          if (data.imageFiles && data.imageFiles.length > 0) {
            this.uploadImages(updatedRoom.id, data.imageFiles);
          } else {
            this.showEditDialog = false;
            this.roomToEdit = null;
            this.loadRooms();
          }
        },
        error: (err) => {
          console.error('Failed to update room:', err);
          this.error = 'Salvataggio della camera non riuscito.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      this.roomService.createRoom(data.roomData).subscribe({
        next: (createdRoom) => {
          console.log('Camera creata:', createdRoom);
          if (data.imageFiles && data.imageFiles.length > 0) {
            this.uploadImages(createdRoom.id, data.imageFiles);
          } else {
            this.showEditDialog = false;
            this.loadRooms();
          }
        },
        error: (err) => {
          console.error('Failed to create room:', err);
          this.error = 'Creazione della camera non riuscita.';
          this.showEditDialog = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  private uploadImages(roomId: string, files: File[]): void {
    const formData = new FormData();
    files.forEach(file => formData.append('files', file));
    this.roomService.uploadImages(roomId, formData).subscribe({
      next: () => {
        console.log('Foto caricate.');
        this.showEditDialog = false;
        this.roomToEdit = null;
        this.loadRooms();
      },
      error: (err) => {
        console.error('Failed to upload images:', err);
        this.error = 'Caricamento delle foto non riuscito.';
        this.showEditDialog = false;
        this.cdr.detectChanges();
      },
    });
  }

  private loadRooms(): void {
    this.roomService.getRooms().subscribe({
      next: (rooms) => {
        this.rooms = rooms.map((room: any) => ({
          ...room,
          coverImage: room.imageUrls && room.imageUrls.length > 0 ? room.imageUrls[0] : null
        }));

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.error = 'Non è stato possibile caricare le camere.';
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }
}
