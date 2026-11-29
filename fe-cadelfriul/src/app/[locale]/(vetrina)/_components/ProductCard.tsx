"use client";

import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { ImageOff, ShoppingBag } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { getImageUrl, type Product } from "@/lib/api";

interface ProductCardProps {
  product: Product;
  /** Etichetta e stato del pulsante calcolati dalla pagina (login, disponibilità, carrello) */
  actionLabel: string;
  actionDisabled: boolean;
  onAction: () => void;
}

export default function ProductCard({ product, actionLabel, actionDisabled, onAction }: ProductCardProps) {
  const t = useTranslations("Shop");
  const format = useFormatter();
  const img = product.imageUrls[0] ? getImageUrl(product.imageUrls[0]) : null;
  const lowStock = product.stockQuantity > 0 && product.stockQuantity <= 5;

  return (
    <article className="group flex flex-col">
      <Link href={`/shop/${product.id}`} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
          {img ? (
            <Image src={img} alt="" fill className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" />
          ) : (
            <div className="flex h-full items-center justify-center"><ImageOff className="size-7 text-muted-foreground/40" aria-hidden /></div>
          )}
          {product.stockQuantity === 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium">{t("soldOut")}</span>
          )}
        </div>
        {product.categoryName && <p className="mt-3 text-xs text-muted-foreground">{product.categoryName}</p>}
        <h2 className="mt-1 font-medium leading-snug underline-offset-4 group-hover:underline">{product.name}</h2>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{product.description}</p>
      </Link>
      <div className="mt-auto flex items-center justify-between gap-3 pt-3">
        <div>
          <p className="num font-semibold">{format.number(product.price, { style: "currency", currency: "EUR" })}</p>
          {lowStock && <p className="text-xs text-gold-ink">{t("lowStock", { count: product.stockQuantity })}</p>}
        </div>
        <Button variant="outline" size="sm" onClick={onAction} disabled={actionDisabled} aria-label={`${actionLabel}: ${product.name}`}>
          <ShoppingBag className="size-3.5" aria-hidden /> {actionLabel}
        </Button>
      </div>
    </article>
  );
}
