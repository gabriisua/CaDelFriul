"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowRight, Bike, CalendarDays, MapPin, Package, User } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fetchCustomerDashboard, fetchProfile, type CustomerDashboardResponse } from "@/lib/api";

export default function DashboardPage() {
  const t = useTranslations("Account");
  const format = useFormatter();
  const [firstName, setFirstName] = useState<string | null>(null);
  const [data, setData] = useState<CustomerDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProfile().then((u) => setFirstName(u.firstName)).catch(() => {});
    fetchCustomerDashboard()
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  const stay = data?.upcomingReservation ?? null;
  const date = (iso: string) => format.dateTime(new Date(`${iso}T12:00:00`), { weekday: "short", day: "numeric", month: "long" });
  const nights = stay ? Math.round((Date.parse(stay.checkOutDate) - Date.parse(stay.checkInDate)) / 86_400_000) : 0;

  const links = [
    { href: "/dashboard/orders", icon: Package, title: t("ordersTitle"),
      text: data ? t("activeOrders", { count: data.activeOrdersCount }) : t("ordersText") },
    { href: "/dashboard/addresses", icon: MapPin, title: t("addressesTitle"),
      text: data ? t("savedAddresses", { count: data.savedAddressesCount }) : t("addressesText") },
    { href: "/dashboard/profile", icon: User, title: t("profileTitle"), text: t("profileText") },
  ];

  return (
    <div className="max-w-4xl">
      <h1 className="font-heading text-3xl font-semibold md:text-4xl">
        {firstName ? t("welcomeName", { name: firstName }) : t("welcome")}
      </h1>

      <section className="mt-8 rounded-2xl border border-border bg-card p-6 md:p-8" aria-labelledby="stay-title">
        <h2 id="stay-title" className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden /> {t("nextStay")}
        </h2>
        {loading ? (
          <Skeleton className="mt-4 h-16 w-2/3" />
        ) : stay ? (
          <>
            <p className="mt-3 font-heading text-2xl font-semibold">{stay.room.name}</p>
            <p className="mt-1 text-muted-foreground first-letter:uppercase">
              {date(stay.checkInDate)} – {date(stay.checkOutDate)} · {t("nights", { count: nights })}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/experiences/e-bikes" className={cn(buttonVariants({ size: "lg" }))}>
                <Bike className="size-4" aria-hidden /> {t("addBikes")}
              </Link>
              <Link href="/dashboard/reservations" className={cn(buttonVariants({ variant: "outline", size: "lg" }))}>
                {t("allReservations")}
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-lg">{t("noStay")}</p>
            <Link href="/rooms" className={cn(buttonVariants({ size: "lg" }), "mt-5")}>{t("bookStay")}</Link>
          </>
        )}
      </section>

      <ul className="mt-6 grid gap-4 md:grid-cols-3">
        {links.map(({ href, icon: Icon, title, text }) => (
          <li key={href}>
            <Link href={href} className="group flex h-full flex-col rounded-2xl border border-border p-5 transition-colors hover:border-foreground/30">
              <Icon className="size-5 text-gold-ink" aria-hidden />
              <span className="mt-3 font-medium">{title}</span>
              <span className="mt-1 text-sm text-muted-foreground">{loading && href !== "/dashboard/profile" ? "…" : text}</span>
              <ArrowRight className="mt-4 size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
