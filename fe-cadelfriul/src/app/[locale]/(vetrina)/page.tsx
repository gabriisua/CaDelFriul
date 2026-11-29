import Image from "next/image";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PHOTOS } from "@/lib/media";
import type { Product, Room } from "@/lib/api";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

/** Dati pubblici letti lato server; se il backend non risponde la home resta comunque in piedi. */
async function load<T>(path: string): Promise<T[]> {
  try {
    const res = await fetch(`${API}${path}`);
    return res.ok ? ((await res.json()) as T[]) : [];
  } catch {
    return [];
  }
}

function imageOf(url: string | undefined): string | null {
  if (!url) return null;
  return url.startsWith("http") ? url : `${API}${url}`;
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Home");
  const format = await getFormatter();
  const money = (n: number) => format.number(n, { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

  const [rooms, products] = await Promise.all([load<Room>("/api/rooms"), load<Product>("/api/products")]);
  const featuredRooms = rooms.slice(0, 3);
  const fromPrice = rooms.length ? Math.min(...rooms.map((r) => r.pricePerNight)) : null;
  const shopPicks = products.filter((p) => p.available && p.stockQuantity > 0 && p.imageUrls.length > 0).slice(0, 4);

  const days = [
    { key: "wellness", img: PHOTOS.wellness, href: "/experiences#wellness" },
    { key: "bikes", img: PHOTOS.bike, href: "/experiences/e-bikes" },
    { key: "group", img: PHOTOS.yoga, href: "/experiences#group" },
    { key: "farm", img: PHOTOS.herbs, href: "/experiences#farm" },
  ] as const;

  return (
    <>
      {/* ================= Hero ================= */}
      <section className="relative isolate flex min-h-[calc(100svh-4rem)] items-end overflow-hidden">
        <Image src={PHOTOS.hero} alt={t("heroAlt")} fill priority className="-z-10 object-cover" sizes="100vw" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/30 to-black/5" />
        <div className="mx-auto w-full max-w-7xl px-4 pb-16 md:px-8 md:pb-24">
          <h1 className="max-w-3xl font-heading text-5xl font-semibold leading-[1.05] tracking-[-0.02em] text-white md:text-7xl">
            {t("heroTitle")}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/85 md:text-xl">{t("heroText")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/rooms" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base")}>
              {t("heroCta")}
            </Link>
            <Link
              href="/experiences"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-12 border-white/60 bg-transparent px-6 text-base text-white hover:bg-white/10 hover:text-white"
              )}
            >
              {t("heroSecondary")}
            </Link>
          </div>
        </div>
      </section>

      {/* ================= Intro ================= */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28">
        <div className="grid gap-10 md:grid-cols-[5fr_7fr] md:gap-16">
          <h2 className="font-heading text-3xl font-semibold leading-tight md:text-5xl">{t("introTitle")}</h2>
          <div className="space-y-5 text-lg leading-relaxed text-muted-foreground">
            <p>{t("introP1")}</p>
            <p>{t("introP2")}</p>
          </div>
        </div>
      </section>

      {/* ================= Camere ================= */}
      {featuredRooms.length > 0 && (
        <section className="bg-secondary/60 py-20 md:py-28" aria-labelledby="rooms-title">
          <div className="mx-auto max-w-7xl px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h2 id="rooms-title" className="font-heading text-3xl font-semibold md:text-4xl">{t("roomsTitle")}</h2>
                <p className="mt-3 max-w-xl text-muted-foreground">
                  {fromPrice !== null ? t("roomsText", { price: money(fromPrice) }) : null}
                </p>
              </div>
              <Link href="/rooms" className="inline-flex items-center gap-2 font-medium text-gold-ink hover:underline underline-offset-4">
                {t("roomsAll")} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {featuredRooms.map((room) => {
                const img = imageOf(room.imageUrls[0]);
                return (
                  <Link key={room.id} href={`/rooms/${room.id}`} className="group block">
                    <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
                      {img && (
                        <Image src={img} alt="" fill className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                          sizes="(max-width: 768px) 100vw, 33vw" />
                      )}
                    </div>
                    <div className="mt-4 flex items-baseline justify-between gap-4">
                      <h3 className="font-heading text-xl font-semibold group-hover:underline underline-offset-4">{room.name}</h3>
                      <span className="num shrink-0 text-sm text-muted-foreground">{t("perNight", { price: money(room.pricePerNight) })}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">{room.description}</p>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ================= Le giornate ================= */}
      <section className="mx-auto max-w-7xl px-4 py-20 md:px-8 md:py-28" aria-labelledby="days-title">
        <h2 id="days-title" className="max-w-2xl font-heading text-3xl font-semibold md:text-4xl">{t("daysTitle")}</h2>
        <div className="mt-10 grid gap-4 md:grid-cols-6 md:grid-rows-2">
          {days.map((d, i) => (
            <Link
              key={d.key}
              href={d.href}
              className={cn(
                "group relative isolate flex min-h-72 flex-col justify-end overflow-hidden rounded-2xl p-6 text-white",
                i === 0 && "md:col-span-4 md:row-span-1",
                i === 1 && "md:col-span-2",
                i === 2 && "md:col-span-2",
                i === 3 && "md:col-span-4"
              )}
            >
              <Image src={d.img} alt="" fill className="-z-10 object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                sizes="(max-width: 768px) 100vw, 66vw" />
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <h3 className="font-heading text-2xl font-semibold">{t(`days.${d.key}.title`)}</h3>
              <p className="mt-1 max-w-md text-sm text-white/85">{t(`days.${d.key}.text`)}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ================= Azienda agricola / negozio ================= */}
      {shopPicks.length > 0 && (
        <section className="border-t border-border py-20 md:py-28" aria-labelledby="shop-title">
          <div className="mx-auto max-w-7xl px-4 md:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div>
                <h2 id="shop-title" className="font-heading text-3xl font-semibold md:text-4xl">{t("shopTitle")}</h2>
                <p className="mt-3 max-w-xl text-muted-foreground">{t("shopText")}</p>
              </div>
              <Link href="/shop" className="inline-flex items-center gap-2 font-medium text-gold-ink hover:underline underline-offset-4">
                {t("shopAll")} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            <div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">
              {shopPicks.map((p) => (
                <Link key={p.id} href={`/shop/${p.id}`} className="group block">
                  <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
                    <Image src={imageOf(p.imageUrls[0])!} alt="" fill className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                      sizes="(max-width: 768px) 50vw, 25vw" />
                  </div>
                  <h3 className="mt-3 font-medium leading-snug group-hover:underline underline-offset-4">{p.name}</h3>
                  <p className="num mt-0.5 text-sm text-muted-foreground">
                    {format.number(p.price, { style: "currency", currency: "EUR" })}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ================= Chiusura ================= */}
      <section className="bg-foreground text-background">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-20 md:grid-cols-2 md:px-8 md:py-24">
          <div>
            <h2 className="font-heading text-3xl font-semibold md:text-4xl">{t("closingTitle")}</h2>
            <p className="mt-4 max-w-md text-background/75">{t("closingText")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 md:justify-end">
            <Link href="/rooms" className={cn(buttonVariants({ size: "lg" }), "h-12 px-6 text-base")}>{t("closingCta")}</Link>
            <Link href="/contact" className={cn(buttonVariants({ variant: "outline", size: "lg" }),
              "h-12 border-background/40 bg-transparent px-6 text-base text-background hover:bg-background/10 hover:text-background")}>
              {t("closingContact")}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
