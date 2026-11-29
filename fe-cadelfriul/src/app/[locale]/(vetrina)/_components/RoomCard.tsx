"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { ImageOff, Users } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getRoomImageUrl, type Room } from "@/lib/api";

export default function RoomCard({ room }: { room: Room }) {
  const t = useTranslations("Room");
  const format = useFormatter();
  const img = room.imageUrls[0] ? getRoomImageUrl(room.imageUrls[0]) : null;
  const guests = room.capacity ?? room.maxCapacity ?? 0;

  return (
    <Link href={`/rooms/${room.id}`} className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted">
        {img ? (
          <Image src={img} alt="" fill className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw" />
        ) : (
          <div className="flex h-full items-center justify-center"><ImageOff className="size-8 text-muted-foreground/40" aria-hidden /></div>
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <h2 className="font-heading text-2xl font-semibold underline-offset-4 group-hover:underline">{room.name}</h2>
        <p className="num shrink-0 text-right">
          <span className="font-semibold">{format.number(room.pricePerNight, { style: "currency", currency: "EUR", maximumFractionDigits: 0 })}</span>
          <span className="text-sm text-muted-foreground"> {t("perNight")}</span>
        </p>
      </div>
      <p className="mt-1 text-muted-foreground">{room.description}</p>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        {guests > 0 && (
          <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{t("guests", { count: guests })}</span>
        )}
        {room.amenities.slice(0, 3).map((a) => <span key={a}>· {a}</span>)}
      </p>
    </Link>
  );
}
