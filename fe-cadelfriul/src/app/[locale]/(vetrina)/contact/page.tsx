"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Mail, MapPin, Phone } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const RESORT_COORDS = { lat: 46.187583, lng: 12.89075 };
const EMAIL = "info@cadelfriul.it";
const PHONE = "+39 0432 123 456";

export default function ContactPage() {
  const locale = useLocale();
  const t = useTranslations("Contact");
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [message, setMessage] = useState("");

  const mapSrc = `https://maps.google.com/maps?q=${RESORT_COORDS.lat},${RESORT_COORDS.lng}&hl=${locale}&z=15&output=embed`;

  /** Nessun server di posta: il messaggio si apre già compilato nel programma email dell'utente. */
  function openMail(e: React.FormEvent) {
    e.preventDefault();
    const subject = topic.trim() || t("defaultSubject");
    const body = `${message.trim()}\n\n${name.trim()}`;
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
      <header className="max-w-3xl">
        <h1 className="font-heading text-4xl font-semibold leading-tight md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t("intro")}</p>
      </header>

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <div>
          <ul className="space-y-5">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden />
              <span><span className="block text-sm font-medium">{t("address")}</span>
                <span className="text-muted-foreground">Via del Resort, 1 · 33010 Friuli, {t("country")}</span></span>
            </li>
            <li className="flex gap-3">
              <Phone className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden />
              <span><span className="block text-sm font-medium">{t("phone")}</span>
                <a href={`tel:${PHONE.replace(/\s/g, "")}`} className="num text-muted-foreground underline-offset-4 hover:underline">{PHONE}</a></span>
            </li>
            <li className="flex gap-3">
              <Mail className="mt-0.5 size-5 shrink-0 text-gold-ink" aria-hidden />
              <span><span className="block text-sm font-medium">{t("email")}</span>
                <a href={`mailto:${EMAIL}`} className="text-muted-foreground underline-offset-4 hover:underline">{EMAIL}</a></span>
            </li>
          </ul>

          <h2 className="mt-10 font-heading text-2xl font-semibold">{t("whereToFindUs")}</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-border">
            <iframe src={mapSrc} title={t("mapAria")} loading="lazy" allowFullScreen referrerPolicy="no-referrer-when-downgrade"
              className="h-[360px] w-full border-0 md:h-[420px]" />
          </div>
        </div>

        <div className="md:pl-6">
          <h2 className="font-heading text-2xl font-semibold">{t("writeTitle")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("writeIntro")}</p>
          <form className="mt-6 space-y-5" onSubmit={openMail}>
            <div className="space-y-2">
              <Label htmlFor="name">{t("name")}</Label>
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="topic">{t("topic")}</Label>
              <Input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t("topicPlaceholder")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="message">{t("message")}</Label>
              <textarea id="message" rows={6} required value={message} onChange={(e) => setMessage(e.target.value)}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            </div>
            <Button type="submit" size="lg" disabled={!message.trim()}>
              <Mail className="size-4" aria-hidden /> {t("send")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("sendHint")}</p>
          </form>
        </div>
      </div>
    </div>
  );
}
