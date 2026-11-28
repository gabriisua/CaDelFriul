import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Order } from '../models/order.model';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly api = inject(ApiService);

  getOrders(): Observable<Order[]> {
    return this.api.get<Order[]>('/orders');
  }

  getOrderById(id: string): Observable<Order> {
    return this.api.get<Order>(`/orders/${id}`);
  }

  updateOrderStatus(id: string, status: string): Observable<Order> {
    return this.api.put<Order>(`/orders/${id}/status`, { status });
  }
}
