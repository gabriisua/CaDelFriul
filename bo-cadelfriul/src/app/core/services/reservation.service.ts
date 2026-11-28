import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AdminRoomReservationResponse,
  AdminReservationPage,
  AdminRoomReservationStatus,
} from '../models/reservation.model';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/reservations/rooms`;

  getAdminReservations(): Observable<AdminRoomReservationResponse[]> {
    // Il backend pagina a 20 per default: le chiedo tutte, ordinate per arrivo
    return this.http
      .get<AdminReservationPage>(this.baseUrl, { params: { size: 1000, sort: 'checkInDate,asc' } })
      .pipe(map((page) => page.content));
  }

  refund(id: string): Observable<AdminRoomReservationResponse> {
    return this.http.post<AdminRoomReservationResponse>(`${this.baseUrl}/${id}/refund`, {});
  }

  updateReservationStatus(id: string, status: AdminRoomReservationStatus): Observable<AdminRoomReservationResponse> {
    // Il backend si aspetta { "status": "..." } (ReservationStatusUpdateRequest):
    // prima veniva inviata la sola stringa e la richiesta falliva sempre con 400.
    return this.http.put<AdminRoomReservationResponse>(`${this.baseUrl}/${id}/status`, { status });
  }
}
