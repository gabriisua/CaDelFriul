"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LogOut, Menu, X, ShoppingBag } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";

const navItems = [
    { href: "/dashboard", label: "overview" },
    { href: "/dashboard/reservations", label: "reservations" },
    { href: "/dashboard/orders", label: "orders" },
    { href: "/dashboard/addresses", label: "addresses" },
    { href: "/dashboard/profile", label: "profile" },
];

export default function SidebarNav() {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const [isMounted, setIsMounted] = useState(false);
    const { user, loading, logout } = useAuth();
    const t = useTranslations("Account");
    const pathname = usePathname();
    const router = useRouter();

    useEffect(() => {
        setIsMounted(true);
    }, []);

    const handleLogout = async () => {
        setLoggingOut(true);
        try {
            await logout();
        } catch {
            // best-effort logout — still redirect
        }
        router.push("/");
    };

    const sidebarContent = (
        <div className="flex h-full flex-col">
            {/* 1. SEZIONE PROFILO UTENTE */}
            {!isMounted ? (
                <div className="flex items-center gap-3 px-6 py-6">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                    </div>
                </div>
            ) : loading ? (
                <div className="flex items-center gap-3 px-6 py-6">
                    <Skeleton className="size-10 rounded-full" />
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                    </div>
                </div>
            ) : user ? (
                <div className="flex items-center gap-3 px-6 py-6">
                    <div className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground">
                        {user.firstName.charAt(0).toUpperCase()}
                        {user.lastName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <p className="text-sm font-medium text-sidebar-foreground">
                            {user.firstName} {user.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                </div>
            ) : (
                <div className="flex items-center gap-3 px-6 py-6">
                    <div className="flex size-10 items-center justify-center rounded-full bg-accent text-sm font-medium text-accent-foreground">
                        G
                    </div>
                    <div>
                        <p className="text-sm font-medium text-sidebar-foreground">{t("guest")}</p>
                        <p className="text-xs text-muted-foreground">{t("notSignedIn")}</p>
                    </div>
                </div>
            )}

            <Separator />

            {/* 2. CALL TO ACTION: BACK TO SHOP (Spostata qui in alto!) */}
            <div className="px-3 pt-6 pb-2">
                <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="group flex w-full items-center justify-center gap-2 rounded-lg border border-foreground/15 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-background"
                >
                    <ShoppingBag className="size-4 transition-transform group-hover:-translate-y-0.5" />
                    <span>{t("backToSite")}</span>
                </Link>
            </div>

            {/* 3. MENU DI NAVIGAZIONE */}
            <nav className="flex-1 space-y-1 px-3 py-2">
                {navItems.map((item) => {
                    const isActive =
                        item.href === "/dashboard"
                            ? pathname === "/dashboard"
                            : pathname.startsWith(item.href);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                                "flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                                isActive
                                    ? "bg-background font-semibold text-foreground shadow-sm"
                                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                            )}
                        >
                            {t(`nav.${item.label}`)}
                        </Link>
                    );
                })}
            </nav>

            {/* 4. FOOTER SIDEBAR: LOGOUT */}
            <div className="mt-auto px-3 pb-6 pt-4">
                <Separator className="mb-6" />
                <button
                    onClick={handleLogout}
                    disabled={loggingOut}
                    className="group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                >
                    <LogOut className="size-4 transition-transform group-hover:-translate-x-0.5" />
                    <span>{loggingOut ? t("loggingOut") : t("logout")}</span>
                </button>
            </div>
        </div>
    );

    return (
        <>
            <button
                className="fixed left-4 top-4 z-50 md:hidden"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label={mobileOpen ? t("closeMenu") : t("openMenu")}
            >
                {mobileOpen ? (
                    <X className="size-5 text-foreground" />
                ) : (
                    <Menu className="size-5 text-foreground" />
                )}
            </button>

            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 self-start border-r border-border bg-sidebar md:block">
                {sidebarContent}
            </aside>

            {mobileOpen && (
                <div className="fixed inset-0 z-40 md:hidden">
                    <div
                        className="absolute inset-0 bg-black/50"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="relative h-full w-64 bg-sidebar shadow-lg">
                        {sidebarContent}
                    </aside>
                </div>
            )}
        </>
    );
}