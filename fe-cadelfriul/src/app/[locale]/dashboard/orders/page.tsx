"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchOrders, type Order } from "@/lib/api";
import StatusPill from "../_components/StatusPill";

const TONES: Record<string, "success" | "info" | "gold" | "danger" | "neutral"> = {
  PENDING: "neutral", PAID: "gold", PROCESSING: "info", SHIPPED: "info", DELIVERED: "success", CANCELLED: "danger",
};

export default function OrdersPage() {
  const t = useTranslations("Account");
  const format = useFormatter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchOrders()
      .then((o) => setOrders([...o].sort((a, b) => b.createdAt.localeCompare(a.createdAt))))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-4xl">
      <h1 className="font-heading text-3xl font-semibold">{t("ordersTitle")}</h1>
      <p className="mt-2 text-muted-foreground">{t("ordersIntro")}</p>

      {loading ? (
        <div className="mt-8 space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : error ? (
        <p className="mt-8 rounded-lg bg-destructive/10 px-4 py-3 text-destructive" role="alert">{t("loadError")}</p>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
          <p>{t("noOrders")}</p>
          <Link href="/shop" className="mt-3 inline-block font-medium text-gold-ink underline-offset-4 hover:underline">{t("goShop")}</Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-border p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{t("orderNumber", { code: o.id.slice(0, 8).toUpperCase() })}</p>
                  <p className="text-sm text-muted-foreground">{format.dateTime(new Date(o.createdAt), { day: "numeric", month: "long", year: "numeric" })}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusPill tone={TONES[o.status] ?? "neutral"}>{t(`orderStatus.${o.status}`)}</StatusPill>
                  <span className="num font-semibold">{format.number(o.totalAmount, { style: "currency", currency: "EUR" })}</span>
                </div>
              </div>
              {o.items?.length > 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  {o.items.map((i) => `${i.quantity} × ${i.productName}`).join(" · ")}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
