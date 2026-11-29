import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PHOTOS } from "@/lib/media";

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("About");

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
      <div className="grid gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <h1 className="font-heading text-4xl font-semibold leading-tight md:text-5xl">{t("title")}</h1>
          <p className="mt-6 text-lg leading-relaxed text-muted-foreground">{t("lead")}</p>
          {(["place", "farm", "time"] as const).map((k) => (
            <section key={k} className="mt-10" aria-labelledby={`about-${k}`}>
              <h2 id={`about-${k}`} className="font-heading text-2xl font-semibold">{t(`${k}.title`)}</h2>
              <p className="mt-3 leading-relaxed text-muted-foreground">{t(`${k}.text`)}</p>
            </section>
          ))}
        </div>
        <div className="grid gap-4 self-start md:sticky md:top-24">
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
            <Image src={PHOTOS.vineyard} alt="" fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" priority />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
              <Image src={PHOTOS.honey} alt="" fill className="object-cover" sizes="25vw" />
            </div>
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
              <Image src={PHOTOS.oil} alt="" fill className="object-cover" sizes="25vw" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
