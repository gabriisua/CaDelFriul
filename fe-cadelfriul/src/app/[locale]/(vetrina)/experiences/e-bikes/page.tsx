"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Bike, Check, Mountain, Zap } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import {
  AuthError,
  bookBikes,
  cancelBikeRental,
  fetchBikeAvailability,
  fetchBikeRates,
  fetchMyBikeRentals,
  fetchMyRoomReservations,
  type BikeRate,
  type BikeRental,
  type BikeType,
  type RoomReservationResponse,
} from "@/lib/api";

/** Data locale in formato yyyy-MM-dd (non UTC: a mezzanotte toISOString sbaglierebbe giorno). */
function isoDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}

const noop = () => () => {};

/** false durante il render sul server e l'idratazione, true dopo: evita differenze server/client sul riquadro di login. */
function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

const TYPE_ICON: Record<BikeType, typeof Bike> = { GRAVEL: Mountain, ELECTRIC: Zap };

export default function EBikesPage() {
  const t = useTranslations("Bikes");
  const locale = useLocale();
  const { user, loading: authLoading } = useAuth();
  const mounted = useMounted();

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }),
    [locale]
  );
  const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }) =>
    new Intl.DateTimeFormat(locale, opts).format(new Date(`${iso}T12:00:00`));

  const today = isoDay();
  const [rates, setRates] = useState<BikeRate[] | null>(null);
  const [stays, setStays] = useState<RoomReservationResponse[] | null>(null);
  const [rentals, setRentals] = useState<BikeRental[]>([]);

  const [stayId, setStayId] = useState("");
  const [type, setType] = useState<BikeType>("ELECTRIC");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [quantity, setQuantity] = useState(1);
  /** Ultima disponibilità letta, legata alla richiesta (tipo + date) che l'ha prodotta */
  const [avail, setAvail] = useState<{ key: string; free: number | null } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tariffe: pubbliche
  useEffect(() => {
    fetchBikeRates().then(setRates).catch(() => setRates([]));
  }, []);

  // Soggiorni confermati (in corso o futuri) e noleggi dell'ospite
  useEffect(() => {
    if (!user) return;
    fetchMyRoomReservations()
      .then((list) => {
        const valid = list
          .filter((r) => r.status === "CONFIRMED" && r.checkOutDate >= today)
          .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate));
        setStays(valid);
        if (valid[0]) {
          const first = valid[0].checkInDate > today ? valid[0].checkInDate : today;
          setStayId(valid[0].id);
          setStartDate(first);
          setEndDate(first);
        }
      })
      .catch(() => setStays([]));
    fetchMyBikeRentals().then(setRentals).catch(() => setRentals([]));
  }, [user, today]);

  /** Seleziona un soggiorno e propone come date il primo giorno utile */
  function selectStay(s: RoomReservationResponse) {
    const first = s.checkInDate > today ? s.checkInDate : today;
    setStayId(s.id);
    setStartDate(first);
    setEndDate(first);
  }

  const stay = stays?.find((s) => s.id === stayId) ?? null;
  const minDate = stay ? (stay.checkInDate > today ? stay.checkInDate : today) : today;
  const maxDate = stay?.checkOutDate ?? "";


  const datesValid = !!stay && startDate >= minDate && endDate >= startDate && endDate <= maxDate;
  const days = datesValid ? daysBetween(startDate, endDate) : 0;
  const rate = rates?.find((r) => r.type === type) ?? null;

  // Disponibilità: minimo di bici libere su tutti i giorni scelti
  const availKey = datesValid ? `${type}|${startDate}|${endDate}` : null;
  const free = availKey && avail?.key === availKey ? avail.free : null;
  const checking = availKey !== null && avail?.key !== availKey;
  useEffect(() => {
    if (!availKey) return;
    let stale = false;
    fetchBikeAvailability(type, startDate, endDate)
      .then((a) => !stale && setAvail({ key: availKey, free: Math.min(...a.days.map((d) => d.available)) }))
      .catch(() => !stale && setAvail({ key: availKey, free: null }));
    return () => {
      stale = true;
    };
  }, [availKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const canBook = datesValid && free !== null && free >= quantity && !submitting && !!rate;

  async function handleBook() {
    if (!canBook || !stay) return;
    setSubmitting(true);
    try {
      const created = await bookBikes({ reservationId: stay.id, type, startDate, endDate, quantity });
      setRentals((prev) => [...created, ...prev]);
      toast.success(t("booked", { date: fmtDate(startDate, { day: "numeric", month: "long" }) }));
      setAvail((a) => (a && a.free !== null ? { ...a, free: a.free - quantity } : a));
      setQuantity(1);
    } catch (e) {
      toast.error(e instanceof AuthError && e.serverMessage ? e.serverMessage : t("errorGeneric"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    try {
      const updated = await cancelBikeRental(id);
      setRentals((prev) => prev.map((r) => (r.id === id ? updated : r)));
      toast.success(t("cancelled"));
    } catch (e) {
      toast.error(e instanceof AuthError && e.serverMessage ? e.serverMessage : t("errorGeneric"));
    }
  }

  const activeRentals = rentals.filter((r) => r.status !== "CANCELLED" && r.endDate >= today);

  return (
    <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
      <h1 className="font-heading text-3xl font-semibold md:text-4xl">{t("title")}</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">{t("intro")}</p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Tipologie */}
        <section aria-label={t("type")}>
          <div className="grid gap-4 sm:grid-cols-2">
            {rates === null
              ? [0, 1].map((i) => <Skeleton key={i} className="h-56 rounded-xl" />)
              : rates.map((r) => {
                  const Icon = TYPE_ICON[r.type] ?? Bike;
                  const selected = type === r.type;
                  return (
                    <button
                      key={r.type}
                      type="button"
                      onClick={() => setType(r.type)}
                      aria-pressed={selected}
                      className={cn(
                        "relative flex flex-col rounded-xl border p-6 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        selected ? "border-foreground bg-muted/40" : "border-border hover:border-foreground/40"
                      )}
                    >
                      {selected && (
                        <span className="absolute right-4 top-4 flex size-6 items-center justify-center rounded-full bg-foreground text-background">
                          <Check className="size-4" aria-hidden />
                        </span>
                      )}
                      <Icon className="size-7 text-accent" aria-hidden />
                      <span className="mt-4 font-heading text-xl font-semibold">{r.displayName}</span>
                      <span className="mt-2 text-sm text-muted-foreground">{r.description}</span>
                      <span className="mt-5 text-2xl font-semibold tabular-nums">
                        {t("perDay", { price: money.format(r.pricePerDay) })}
                      </span>
                      <span className="mt-1 text-sm text-muted-foreground">
                        {t("deposit", { amount: money.format(r.depositAmount) })} · {t("fleet", { count: r.fleetSize })}
                      </span>
                    </button>
                  );
                })}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">{t("payOnSite")}</p>
        </section>

        {/* Prenotazione */}
        <section className="rounded-xl border border-border p-6 lg:sticky lg:top-24 lg:self-start" aria-labelledby="book-title">
          {!mounted || authLoading ? (
            <Skeleton className="h-48" />
          ) : !user ? (
            <>
              <h2 id="book-title" className="font-heading text-lg font-semibold">{t("loginTitle")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("loginText")}</p>
              <Link href="/login?redirect=/experiences/e-bikes" className={cn(buttonVariants({ size: "lg" }), "mt-6 w-full")}>
                {t("loginCta")}
              </Link>
            </>
          ) : stays === null ? (
            <Skeleton className="h-48" />
          ) : stays.length === 0 ? (
            <>
              <h2 id="book-title" className="font-heading text-lg font-semibold">{t("noStayTitle")}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t("noStayText")}</p>
              <Link href="/rooms" className={cn(buttonVariants({ size: "lg", variant: "secondary" }), "mt-6 w-full")}>
                {t("noStayCta")}
              </Link>
            </>
          ) : (
            <>
              <h2 id="book-title" className="font-heading text-lg font-semibold">{t("bookTitle")}</h2>
              <div className="mt-5 space-y-4">
                {stays.length > 1 && (
                  <div>
                    <Label htmlFor="stay">{t("stay")}</Label>
                    <select
                      id="stay"
                      value={stayId}
                      onChange={(e) => {
                        const s = stays.find((x) => x.id === e.target.value);
                        if (s) selectStay(s);
                      }}
                      className="mt-1 h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                    >
                      {stays.map((s) => (
                        <option key={s.id} value={s.id}>
                          {t("stayOption", { room: s.room.name, from: fmtDate(s.checkInDate), to: fmtDate(s.checkOutDate) })}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {stay && stays.length === 1 && (
                  <p className="text-sm text-muted-foreground">
                    {t("stayOption", { room: stay.room.name, from: fmtDate(stay.checkInDate), to: fmtDate(stay.checkOutDate) })}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="start-date">{t("from")}</Label>
                    <Input id="start-date" type="date" className="mt-1" min={minDate} max={maxDate} value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        if (endDate < e.target.value) setEndDate(e.target.value);
                      }} />
                  </div>
                  <div>
                    <Label htmlFor="end-date">{t("to")}</Label>
                    <Input id="end-date" type="date" className="mt-1" min={startDate || minDate} max={maxDate} value={endDate}
                      onChange={(e) => setEndDate(e.target.value)} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="qty">{t("quantity")}</Label>
                  <select id="qty" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}
                    className="mt-1 h-10 w-full rounded-md border border-input bg-transparent px-3 text-sm">
                    {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <p className={cn("text-sm", free !== null && free < quantity ? "text-destructive" : "text-muted-foreground")} aria-live="polite">
                  {checking ? t("checking") : free !== null ? t("free", { count: free }) : ""}
                </p>
              </div>

              <Separator className="my-5" />

              <dl className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{rate?.displayName} × {quantity}</dt>
                  <dd>{days ? t("days", { count: days }) : "—"}</dd>
                </div>
                <div className="flex justify-between text-base font-semibold">
                  <dt>{t("total")}</dt>
                  <dd className="tabular-nums">{rate && days ? money.format(rate.pricePerDay * days * quantity) : "—"}</dd>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <dt>{t("depositTotal")}</dt>
                  <dd className="tabular-nums">{rate ? money.format(rate.depositAmount * quantity) : "—"}</dd>
                </div>
              </dl>

              <Button size="lg" className="mt-6 w-full" onClick={handleBook} disabled={!canBook}>
                {submitting ? t("booking") : t("book")}
              </Button>
            </>
          )}

          {activeRentals.length > 0 && (
            <div className="mt-8">
              <h3 className="font-heading text-base font-semibold">{t("myRentals")}</h3>
              <ul className="mt-3 divide-y divide-border text-sm">
                {activeRentals.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      <span className="block font-medium">
                        {rates?.find((x) => x.type === r.type)?.displayName ?? r.type} · {t(`status_${r.status}`)}
                      </span>
                      <span className="block text-muted-foreground">
                        {t("dateHint", { from: fmtDate(r.startDate), to: fmtDate(r.endDate) })} · {money.format(r.totalPrice)}
                      </span>
                    </span>
                    {r.status === "BOOKED" && r.startDate > today && (
                      <Button variant="ghost" size="sm" onClick={() => handleCancel(r.id)}>{t("cancel")}</Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
