import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

/** Vecchia vetrina con prodotti finti: il catalogo vero è /shop. */
export default async function ProductsPage() {
  redirect({ href: "/shop", locale: await getLocale() });
}
