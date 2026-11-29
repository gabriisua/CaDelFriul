"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { AuthError, registerCustomer } from "@/lib/api";
import { safeRedirect } from "@/lib/redirect";
import { useAuth } from "@/context/AuthContext";

const MIN_PASSWORD = 8;

function RegisterForm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const redirect = useSearchParams().get("redirect");
  const { login } = useAuth();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirm: "" });
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const problems = {
    names: !form.firstName.trim() || !form.lastName.trim(),
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email),
    password: form.password.length < MIN_PASSWORD,
    confirm: form.confirm !== form.password,
  };
  const valid = !Object.values(problems).some(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setLoading(true);
    setError(null);
    try {
      await registerCustomer({
        email: form.email.trim(),
        password: form.password,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || undefined,
      });
      // Account creato: accesso automatico e ritorno dove l'ospite stava andando
      await login(form.email.trim(), form.password);
      router.push(safeRedirect(redirect));
    } catch (err) {
      const msg = err instanceof AuthError ? err.serverMessage ?? "" : "";
      setError(msg.includes("already in use") ? t("emailInUse") : t("genericError"));
      setLoading(false);
    }
  };

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold">{t("registerTitle")}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{t("registerIntro")}</p>
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="firstName">{t("firstName")}</Label>
            <Input id="firstName" autoComplete="given-name" value={form.firstName} onChange={set("firstName")} aria-invalid={touched && !form.firstName.trim()} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">{t("lastName")}</Label>
            <Input id="lastName" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} aria-invalid={touched && !form.lastName.trim()} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} aria-invalid={touched && problems.email} />
          {touched && problems.email && <p className="text-xs text-destructive">{t("emailInvalid")}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">{t("phone")} <span className="font-normal text-muted-foreground">({t("optional")})</span></Label>
          <Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={set("phone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">{t("password")}</Label>
          <Input id="password" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} aria-invalid={touched && problems.password} aria-describedby="pw-hint" />
          <p id="pw-hint" className={touched && problems.password ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>{t("passwordHint", { min: MIN_PASSWORD })}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{t("confirmPassword")}</Label>
          <Input id="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} aria-invalid={touched && problems.confirm} />
          {touched && problems.confirm && <p className="text-xs text-destructive">{t("passwordMismatch")}</p>}
        </div>
        {touched && problems.names && <p className="text-xs text-destructive">{t("namesRequired")}</p>}
        {error && <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? t("creating") : t("createAccount")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href={redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login"} className="font-medium text-gold-ink underline-offset-4 hover:underline">{t("signIn")}</Link>
      </p>
    </>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}
