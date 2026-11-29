"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { confirmPasswordReset, requestPasswordReset } from "@/lib/api";

const MIN_PASSWORD = 8;

/** Senza token: chiede l'email e invia il link. Con ?token=: imposta la nuova password. */
function ResetForm() {
  const t = useTranslations("Auth");
  const token = useSearchParams().get("token");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "sent" | "done" | "error">("idle");

  if (state === "sent") {
    return (
      <>
        <h1 className="font-heading text-2xl font-semibold">{t("checkEmailTitle")}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("checkEmailText", { email })}</p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-gold-ink underline-offset-4 hover:underline">{t("backToLogin")}</Link>
      </>
    );
  }
  if (state === "done") {
    return (
      <>
        <h1 className="font-heading text-2xl font-semibold">{t("passwordChangedTitle")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("passwordChangedText")}</p>
        <Link href="/login" className="mt-6 inline-block text-sm font-medium text-gold-ink underline-offset-4 hover:underline">{t("signIn")}</Link>
      </>
    );
  }

  if (token) {
    const invalid = password.length < MIN_PASSWORD || password !== confirm;
    return (
      <>
        <h1 className="mb-6 font-heading text-2xl font-semibold">{t("newPasswordTitle")}</h1>
        <form className="space-y-4" noValidate onSubmit={async (e) => {
          e.preventDefault();
          if (invalid) return;
          setState("loading");
          try { await confirmPasswordReset(token, password); setState("done"); } catch { setState("error"); }
        }}>
          <div className="space-y-2">
            <Label htmlFor="password">{t("newPassword")}</Label>
            <Input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t("passwordHint", { min: MIN_PASSWORD })}</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm">{t("confirmPassword")}</Label>
            <Input id="confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            {confirm && password !== confirm && <p className="text-xs text-destructive">{t("passwordMismatch")}</p>}
          </div>
          {state === "error" && <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{t("linkExpired")}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={invalid || state === "loading"}>{t("savePassword")}</Button>
        </form>
      </>
    );
  }

  return (
    <>
      <h1 className="font-heading text-2xl font-semibold">{t("resetTitle")}</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">{t("resetIntro")}</p>
      <form className="space-y-4" noValidate onSubmit={async (e) => {
        e.preventDefault();
        if (!email) return;
        setState("loading");
        try { await requestPasswordReset(email.trim()); setState("sent"); } catch { setState("error"); }
      }}>
        <div className="space-y-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        {state === "error" && <p className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">{t("genericError")}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={!email || state === "loading"}>{t("sendLink")}</Button>
      </form>
      <Link href="/login" className="mt-6 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline">{t("backToLogin")}</Link>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
