"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { AuthError } from "@/lib/api";
import { safeRedirect } from "@/lib/redirect";
import { useAuth } from "@/context/AuthContext";


function LoginForm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const redirect = useSearchParams().get("redirect");
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
      router.push(safeRedirect(redirect));
    } catch (err) {
      setError(err instanceof AuthError && err.status < 500 ? t("invalidCredentials") : t("genericError"));
    } finally {
      setLoading(false);
    }
  };

  const registerHref = redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register";

  return (
    <>
      <h1 className="mb-6 font-heading text-2xl font-semibold">{t("loginTitle")}</h1>
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">{t("password")}</Label>
            <Link href="/reset-password" className="text-sm text-gold-ink underline-offset-4 hover:underline">{t("forgot")}</Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={loading || !email || !password}>
          {loading ? t("signingIn") : t("signIn")}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href={registerHref} className="font-medium text-gold-ink underline-offset-4 hover:underline">{t("createAccount")}</Link>
      </p>
    </>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
