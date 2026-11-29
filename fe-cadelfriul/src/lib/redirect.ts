/** Accetta solo percorsi interni come destinazione dopo login/registrazione (evita open redirect). */
export function safeRedirect(value: string | null, fallback = "/dashboard"): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}
