import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function Footer() {
  const t = useTranslations("Footer");
  const nav = useTranslations("Nav");
  const links = [
    { href: "/rooms", key: "rooms" },
    { href: "/experiences", key: "experiences" },
    { href: "/experiences/e-bikes", key: "bikes" },
    { href: "/shop", key: "shop" },
    { href: "/about", key: "about" },
    { href: "/contact", key: "contact" },
  ] as const;

  return (
    <footer className="bg-secondary text-secondary-foreground">
      <div className="mx-auto max-w-7xl px-4 py-14 md:px-8">
        <div className="grid gap-10 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="font-heading text-2xl font-semibold">Ca&apos; del Friul</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-muted-foreground">{t("tagline")}</p>
          </div>
          <nav aria-label={t("explore")}>
            <h2 className="mb-3 text-sm font-semibold">{t("explore")}</h2>
            <ul className="space-y-2 text-sm">
              {links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-foreground/80 underline-offset-4 hover:text-foreground hover:underline">
                    {l.key === "bikes" ? t("bikes") : nav(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div>
            <h2 className="mb-3 text-sm font-semibold">{t("contact")}</h2>
            <address className="space-y-2 text-sm not-italic text-muted-foreground">
              <p>Via del Resort, 1<br />33010 Friuli, {t("country")}</p>
              <p className="num">+39 0432 123 456</p>
              <p>info@cadelfriul.it</p>
            </address>
          </div>
        </div>
        <div className="mt-12 border-t border-foreground/10 pt-6 text-sm text-muted-foreground">
          © {new Date().getFullYear()} Ca&apos; del Friul. {t("rights")}
        </div>
      </div>
    </footer>
  );
}
