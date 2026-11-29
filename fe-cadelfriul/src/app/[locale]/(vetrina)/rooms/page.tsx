"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import RoomCard from "../_components/RoomCard";
import { fetchRooms, type Room } from "@/lib/api";

export default function RoomsPage() {
  const t = useTranslations("Rooms");
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetchRooms()
      .then(setRooms)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
      <header className="max-w-3xl">
        <h1 className="font-heading text-4xl font-semibold leading-tight md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t("intro")}</p>
      </header>

      {loading ? (
        <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-2">
          {[1, 2].map((i) => <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-muted" />)}
        </div>
      ) : error ? (
        <p className="mt-12 rounded-lg bg-destructive/10 px-4 py-3 text-destructive" role="alert">{t("error")}</p>
      ) : rooms.length === 0 ? (
        <p className="mt-12 text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-14 md:grid-cols-2">
          {rooms.map((room) => <RoomCard key={room.id} room={room} />)}
        </div>
      )}

      <p className="mt-16 max-w-2xl text-sm text-muted-foreground">{t("note")}</p>
    </div>
  );
}
