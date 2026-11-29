import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { PHOTOS } from "@/lib/media";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { key: "wellness", img: PHOTOS.wellness, href: "/contact" },
  { key: "bikes", img: PHOTOS.bikeLight, href: "/experiences/e-bikes" },
  { key: "group", img: PHOTOS.yoga, href: "/contact" },
  { key: "training", img: PHOTOS.training, href: null },
  { key: "farm", img: PHOTOS.herbs, href: "/shop" },
] as const;

export default async function ExperiencesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("Experiences");

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
      <header className="max-w-3xl">
        <h1 className="font-heading text-4xl font-semibold leading-tight md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t("intro")}</p>
      </header>

      <div className="mt-16 space-y-20 md:space-y-28">
        {SECTIONS.map((s, i) => (
          <section key={s.key} id={s.key} className="grid scroll-mt-24 items-center gap-8 md:grid-cols-2 md:gap-16" aria-labelledby={`${s.key}-title`}>
            <div className={cn("relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted", i % 2 === 1 && "md:order-2")}>
              <Image src={s.img} alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
            </div>
            <div>
              <h2 id={`${s.key}-title`} className="font-heading text-3xl font-semibold">{t(`${s.key}.title`)}</h2>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t(`${s.key}.text`)}</p>
              <p className="mt-4 text-sm font-medium">{t(`${s.key}.how`)}</p>
              {s.href && (
                <Link href={s.href} className="mt-6 inline-flex items-center gap-2 font-medium text-gold-ink underline-offset-4 hover:underline">
                  {t(`${s.key}.cta`)} <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
