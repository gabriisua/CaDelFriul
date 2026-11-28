import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Bike, BikeRate, BikeRental, BikeRequest, BikeType, DepositStatus, MaintenanceAction, MaintenanceEntry,
} from '../models/bike.model';

@Injectable({ providedIn: 'root' })
export class BikeService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/api`;

  rates(): Observable<BikeRate[]> {
    return this.http.get<BikeRate[]>(`${this.api}/bikes/rates`);
  }

  updateRate(type: BikeType, body: Pick<BikeRate, 'displayName' | 'description' | 'pricePerDay' | 'depositAmount' | 'imageUrl'>): Observable<BikeRate> {
    return this.http.put<BikeRate>(`${this.api}/admin/bike-rates/${type}`, body);
  }

  bikes(): Observable<Bike[]> {
    return this.http.get<Bike[]>(`${this.api}/admin/bikes`);
  }

  createBike(body: BikeRequest): Observable<Bike> {
    return this.http.post<Bike>(`${this.api}/admin/bikes`, body);
  }

  updateBike(id: string, body: BikeRequest): Observable<Bike> {
    return this.http.put<Bike>(`${this.api}/admin/bikes/${id}`, body);
  }

  maintenance(id: string, action: MaintenanceAction, description?: string | null, cost?: number | null): Observable<Bike> {
    return this.http.post<Bike>(`${this.api}/admin/bikes/${id}/maintenance`, { action, description, cost });
  }

  logs(id: string): Observable<MaintenanceEntry[]> {
    return this.http.get<MaintenanceEntry[]>(`${this.api}/admin/bikes/${id}/maintenance`);
  }

  /** Noleggi che finiscono da `from` in poi (yyyy-MM-dd); senza parametro tutti. */
  rentals(from?: string): Observable<BikeRental[]> {
    const params: Record<string, string> = from ? { from } : {};
    return this.http.get<BikeRental[]>(`${this.api}/admin/bike-rentals`, { params });
  }

  pickup(id: string, bikeId: string, paid: boolean, depositReceived: boolean): Observable<BikeRental> {
    return this.http.post<BikeRental>(`${this.api}/admin/bike-rentals/${id}/pickup`, { bikeId, paid, depositReceived });
  }

  giveBack(id: string, body: { kmDriven: number; damaged: boolean; notes: string | null; paid: boolean;
    depositOutcome: DepositStatus; depositRetained: number | null }): Observable<BikeRental> {
    return this.http.post<BikeRental>(`${this.api}/admin/bike-rentals/${id}/return`, body);
  }

  cancel(id: string): Observable<BikeRental> {
    return this.http.post<BikeRental>(`${this.api}/admin/bike-rentals/${id}/cancel`, {});
  }
}
