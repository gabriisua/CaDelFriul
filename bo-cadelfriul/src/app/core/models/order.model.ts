export interface OrderItem {
  id: string;
  lineTotal: number;
  priceAtPurchase: number;
  productId: string;
  productName: string;
  quantity: number;
}

export interface OrderItemSummary {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  priceAtPurchase: number;
  lineTotal: number;
}

export interface AddressSummary {
  id: string;
  street: string;
  houseNumber: string;
  city: string;
  zipCode: string;
  province: string;
  country: string;
  additionalInfo?: string;
}

export interface CustomerSummary {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email: string;
  phone?: string | null;
}

/** Ordine come restituito da GET /api/admin/orders (OrderResponse del backend). */
export interface Order {
  id: string;
  createdAt: string;
  status: OrderStatus;
  paymentStatus?: string;
  subtotal?: number;
  shippingCost?: number;
  totalAmount: number;
  customer: CustomerSummary | null;
  shippingAddress?: AddressSummary | null;
  billingAddress?: AddressSummary | null;
  items: OrderItem[];
}

export interface OrderDetail {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: string;
  customerId: string;
  customerEmail: string;
  shippingAddress: AddressSummary | null;
  billingAddress: AddressSummary | null;
  items: OrderItemSummary[];
}

export enum OrderStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  PROCESSING = 'PROCESSING',
  SHIPPED = 'SHIPPED',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED',
}
