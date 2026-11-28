/** Etichette italiane e tono visivo degli stati mostrati nel backoffice. */
export type Tone = 'neutral' | 'gold' | 'info' | 'success' | 'danger';
export interface StatusMeta { label: string; tone: Tone; }

export const ORDER_STATUS: Record<string, StatusMeta> = {
  PENDING: { label: 'In attesa di pagamento', tone: 'neutral' },
  PAID: { label: 'Pagato', tone: 'gold' },
  PROCESSING: { label: 'In preparazione', tone: 'info' },
  SHIPPED: { label: 'Spedito', tone: 'info' },
  DELIVERED: { label: 'Consegnato', tone: 'success' },
  CANCELLED: { label: 'Annullato', tone: 'danger' },
};

export const RESERVATION_STATUS: Record<string, StatusMeta> = {
  PENDING: { label: 'In attesa di pagamento', tone: 'gold' },
  CONFIRMED: { label: 'Confermata', tone: 'success' },
  CANCELLED: { label: 'Annullata', tone: 'danger' },
};

export const PAYMENT_STATUS: Record<string, StatusMeta> = {
  PENDING: { label: 'In attesa', tone: 'gold' },
  COMPLETED: { label: 'Pagato', tone: 'success' },
  FAILED: { label: 'Fallito', tone: 'danger' },
  CANCELLED: { label: 'Annullato', tone: 'danger' },
  REFUNDED: { label: 'Rimborsato', tone: 'neutral' },
};

const FALLBACK: StatusMeta = { label: '', tone: 'neutral' };

export function statusMeta(map: Record<string, StatusMeta>, status: string | null | undefined): StatusMeta {
  if (!status) return FALLBACK;
  return map[status] ?? { label: status, tone: 'neutral' };
}

/** Numero d'ordine leggibile ricavato dall'UUID (le prime 8 cifre, maiuscole). */
export function shortId(id: string | null | undefined): string {
  return id ? id.slice(0, 8).toUpperCase() : '';
}
