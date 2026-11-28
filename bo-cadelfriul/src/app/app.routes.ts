import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { AdminLayoutComponent } from './layout/admin-layout.component';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/auth.component').then((m) => m.AuthComponent),
  },
  {
    path: '',
    component: AdminLayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        data: { title: 'Oggi' },
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'products',
        data: { title: 'Prodotti' },
        loadComponent: () =>
          import('./features/products/products.component').then(
            (m) => m.ProductsComponent,
          ),
      },
      {
        path: 'orders',
        data: { title: 'Ordini' },
        loadComponent: () =>
          import('./features/orders/orders.component').then(
            (m) => m.OrdersComponent,
          ),
      },
      {
        path: 'orders/:id',
        data: { title: 'Dettaglio ordine' },
        loadComponent: () =>
          import('./features/orders/order-detail.component').then(
            (m) => m.OrderDetailComponent,
          ),
      },
      {
        path: 'reservations',
        data: { title: 'Prenotazioni' },
        loadComponent: () =>
          import('./features/reservations/reservations-management.component').then(
            (m) => m.ReservationsManagementComponent,
          ),
      },
      {
        path: 'customers',
        data: { title: 'Clienti' },
        loadComponent: () =>
          import('./features/customers/customers.component').then(
            (m) => m.CustomersComponent,
          ),
      },
      {
        path: 'staff',
        data: { title: 'Staff' },
        loadComponent: () =>
          import('./features/staff/staff.component').then(
            (m) => m.StaffComponent,
          ),
      },
      {
        path: 'rooms',
        data: { title: 'Camere' },
        loadComponent: () =>
          import('./features/rooms/rooms.component').then(
            (m) => m.RoomsComponent,
          ),
      },
      {
        path: 'planning',
        data: { title: 'Planning camere' },
        loadComponent: () =>
          import('./features/planning/planning.component').then((m) => m.PlanningComponent),
      },
      {
        path: 'bikes',
        data: { title: 'Bici a noleggio' },
        loadComponent: () =>
          import('./features/bikes/bikes.component').then((m) => m.BikesComponent),
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
    ],
  },
  { path: '**', redirectTo: '' },
];
