"use client";

import { useEffect, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchMyRoomReservations, type RoomReservationResponse } from "@/lib/api";
import StatusPill from "../_components/StatusPill";

const TONES = { CONFIRMED: "success", PENDING: "gold", CANCELLED: "danger" } as const;

export default function ReservationsPage() {
  const t = useTranslations("Account");
  const format = useFormatter();
  const [list, setList] = useState<RoomReservationResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    fetchMyRoomReservations()
      .then((r) => setList(r.filter((x) => x.status !== "CANCELLED").sort((a, b) => b.checkInDate.localeCompare(a.checkInDate))))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const date = (iso: string) => format.dateTime(new Date(`${iso}T12:00:00`), { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  const upcoming = list.filter((r) => r.checkOutDate >= today).reverse();
  const past = list.filter((r) => r.checkOutDate < today);

  const Row = ({ r }: { r: RoomReservationResponse }) => {
    const nights = Math.round((Date.parse(r.checkOutDate) - Date.parse(r.checkInDate)) / 86_400_000);
    return (
      <li className="rounded-2xl border border-border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-heading text-xl font-semibold">{r.room.name}</p>
            <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
              {date(r.checkInDate)} – {date(r.checkOutDate)} · {t("nights", { count: nights })}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <StatusPill tone={TONES[r.status]}>{t(`stayStatus.${r.status}`)}</StatusPill>
            <span className="num font-semibold">{format.number(r.totalPrice, { style: "currency", currency: "EUR" })}</span>
          </div>
        </div>
        {r.status === "CONFIRMED" && r.checkOutDate >= today && (
          <Link href="/experiences/e-bikes" className="mt-4 inline-block text-sm font-medium text-gold-ink underline-offset-4 hover:underline">{t("addBikes")}</Link>
        )}
      </li>
    );
  };

  return (
    <div className="max-w-4xl">
      <h1 className="font-heading text-3xl font-semibold">{t("reservationsTitle")}</h1>
      <p className="mt-2 text-muted-foreground">{t("reservationsIntro")}</p>

      {loading ? (
        <div className="mt-8 space-y-3">{[1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : error ? (
        <p className="mt-8 rounded-lg bg-destructive/10 px-4 py-3 text-destructive" role="alert">{t("loadError")}</p>
      ) : list.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
          <p>{t("noReservations")}</p>
          <Link href="/rooms" className="mt-3 inline-block font-medium text-gold-ink underline-offset-4 hover:underline">{t("bookStay")}</Link>
        </div>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="mt-8" aria-labelledby="up-title">
              <h2 id="up-title" className="text-sm font-medium text-muted-foreground">{t("upcoming")}</h2>
              <ul className="mt-3 space-y-3">{upcoming.map((r) => <Row key={r.id} r={r} />)}</ul>
            </section>
          )}
          {past.length > 0 && (
            <section className="mt-10" aria-labelledby="past-title">
              <h2 id="past-title" className="text-sm font-medium text-muted-foreground">{t("past")}</h2>
              <ul className="mt-3 space-y-3 opacity-80">{past.map((r) => <Row key={r.id} r={r} />)}</ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
