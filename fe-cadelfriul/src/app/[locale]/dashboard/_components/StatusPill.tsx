import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  success: "bg-emerald-50 text-emerald-800",
  info: "bg-sky-50 text-sky-800",
  gold: "bg-amber-50 text-amber-900",
  danger: "bg-red-50 text-red-800",
  neutral: "bg-muted text-foreground/80",
};

/** Pillola di stato con testo scuro della stessa tinta (contrasto ≥ 7:1). */
export default function StatusPill({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium", TONE[tone])}>{children}</span>;
}
