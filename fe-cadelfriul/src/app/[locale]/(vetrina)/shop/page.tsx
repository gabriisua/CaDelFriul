"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { cn } from "@/lib/utils";
import { fetchProducts, getImageUrl, type Product } from "@/lib/api";
import ProductCard from "../_components/ProductCard";

export default function ShopPage() {
  const t = useTranslations("Shop");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [category, setCategory] = useState<string | null>(null);
  const { items: cartItems, addToCart } = useCart();
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    fetchProducts()
      .then(setProducts)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => [...new Set(products.map((p) => p.categoryName).filter(Boolean))] as string[],
    [products]
  );
  const visible = products
    .filter((p) => !category || p.categoryName === category)
    // Prima i disponibili, poi gli esauriti
    .sort((a, b) => Number(b.stockQuantity > 0) - Number(a.stockQuantity > 0));

  function action(product: Product) {
    const inCart = cartItems.find((ci) => ci.productId === product.id);
    if (!isAuthenticated) {
      return { label: t("signInToBuy"), disabled: false, run: () => router.push("/login?redirect=/shop") };
    }
    if (!product.available || product.stockQuantity === 0) return { label: t("soldOut"), disabled: true, run: () => {} };
    if (inCart && inCart.quantity >= product.stockQuantity) return { label: t("maxInCart"), disabled: true, run: () => {} };
    return {
      label: t("add"),
      disabled: false,
      run: () => {
        addToCart({
          productId: product.id,
          productName: product.name,
          price: product.price,
          imageUrl: product.imageUrls[0] ? getImageUrl(product.imageUrls[0]) : "",
          stockQuantity: product.stockQuantity,
        });
        toast.success(t("added", { name: product.name }));
      },
    };
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8 md:py-20">
      <header className="max-w-3xl">
        <h1 className="font-heading text-4xl font-semibold leading-tight md:text-5xl">{t("title")}</h1>
        <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{t("intro")}</p>
        <p className="mt-2 text-sm text-muted-foreground">{t("shipping")}</p>
      </header>

      {categories.length > 1 && (
        <div className="mt-10 flex flex-wrap gap-2" role="group" aria-label={t("filter")}>
          {[null, ...categories].map((c) => (
            <button
              key={c ?? "all"}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-full border px-4 py-1.5 text-sm transition-colors",
                category === c ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40"
              )}
            >
              {c ?? t("all")}
            </button>
          ))}
        </div>
      )}

      {error && <p className="mt-10 rounded-lg bg-destructive/10 px-4 py-3 text-destructive" role="alert">{t("error")}</p>}

      <div className="mt-10 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <div key={i} className="aspect-square animate-pulse rounded-xl bg-muted" />)
          : visible.map((product) => {
              const a = action(product);
              return <ProductCard key={product.id} product={product} actionLabel={a.label} actionDisabled={a.disabled} onAction={a.run} />;
            })}
      </div>

      {!loading && !error && products.length === 0 && <p className="mt-16 text-muted-foreground">{t("empty")}</p>}
    </div>
  );
}
