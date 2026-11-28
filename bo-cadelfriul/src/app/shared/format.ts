/** Nome completo del cliente, o l'email se il nome manca. */
export function customerName(c: { firstName?: string | null; lastName?: string | null; email?: string | null } | null | undefined): string {
  if (!c) return 'Cliente sconosciuto';
  const full = [c.firstName, c.lastName].filter(Boolean).join(' ').trim();
  return full || c.email || 'Cliente sconosciuto';
}

/** Data locale (senza ora) in formato ISO yyyy-MM-dd, per confrontarla con le date del backend. */
export function isoDay(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Numero di notti tra due date ISO. */
export function nights(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);
}
