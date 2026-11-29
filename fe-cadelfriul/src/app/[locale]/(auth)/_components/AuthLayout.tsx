import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations("Auth");
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
      <Link href="/" className="mb-8 text-center">
        <span className="block font-heading text-3xl font-semibold tracking-tight">Ca&apos; del Friul</span>
        <span className="mt-1 block text-sm text-muted-foreground">{t("tagline")}</span>
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-[0_8px_28px_rgba(40,30,20,0.06)]">
        {children}
      </div>
      <Link href="/" className="mt-6 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
        {t("backToSite")}
      </Link>
    </div>
  );
}
