"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { fetchProduct, getImageUrl, type Product } from "@/lib/api";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Images,
  Minus,
  Plus,
  ShoppingCart,
  X,
} from "lucide-react";

function GalleryImage({
  src,
  alt,
  className,
  preload,
  fillMode,
}: {
  src: string;
  alt: string;
  className?: string;
  preload?: boolean;
  fillMode?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  if (failed)
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-muted",
          fillMode ? "h-full w-full" : "w-full aspect-video",
          className
        )}
      >
        <ImageOff className="size-10 text-muted-foreground/30" aria-hidden />
      </div>
    );
  if (!fillMode)
    return (
      <Image
        src={src}
        alt={alt}
        width={800}
        height={800}
        unoptimized
        preload={preload}
        className={cn("w-full h-auto rounded-xl object-cover", className)}
        onError={() => setFailed(true)}
      />
    );
  return (
    <Image
      src={src}
      alt={alt}
      fill
      unoptimized
      preload={preload}
      className={cn("object-cover", className)}
      sizes="(max-width: 768px) 100vw, 50vw"
      onError={() => setFailed(true)}
    />
  );
}

function humanizeAttributeKey(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const t = useTranslations("Product");
  const format = useFormatter();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [mobileIndex, setMobileIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchProduct(id)
      .then((p) => {
        if (!cancelled) {
          setProduct(p);
          setError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProduct(null);
          setError("load");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const fullImageUrls = useMemo(
    () => (product?.imageUrls ?? []).map(getImageUrl),
    [product]
  );

  const imgCount = fullImageUrls.length;

  const maxQuantity =
    product?.stockQuantity ?? Number.MAX_SAFE_INTEGER;

  const handleAddToCart = () => {
    if (!product) return;
    if (!isAuthenticated) {
      router.push(`/login?redirect=/shop/${product.id}`);
      return;
    }
    addToCart({
      productId: product.id,
      productName: product.name,
      price: product.price,
      imageUrl:
        product.imageUrls.length > 0
          ? getImageUrl(product.imageUrls[0])
          : "",
      stockQuantity: product.stockQuantity,
      quantity,
    });
    toast.success(t("added", { name: product.name }));
  };

  const scrollCarousel = (dir: "prev" | "next") => {
    if (!product || product.imageUrls.length === 0) return;
    const len = product.imageUrls.length;
    const next =
      dir === "next"
        ? (mobileIndex + 1) % len
        : (mobileIndex - 1 + len) % len;
    setMobileIndex(next);
    scrollRef.current?.scrollTo({
      left: next * scrollRef.current.clientWidth,
      behavior: "smooth",
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 md:px-8">
      {loading && !product ? (
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          <div className="md:hidden">
            <Skeleton className="h-[400px] w-full rounded-xl" />
          </div>
          <div className="hidden md:block">
            <Skeleton className="h-[600px] w-full rounded-xl" />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-8 w-24" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
          </div>
        </div>
      ) : error && !product ? (
        <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {t("loadError")}
        </div>
      ) : product ? (
        <div className="grid gap-10 lg:grid-cols-2 lg:items-start">
          {/* Left column: image gallery */}
          <section aria-label={t("gallery", { name: product.name })}>
            <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
              {/* Desktop gallery */}
              <div className="relative hidden md:block">
                {imgCount === 0 && (
                  <div className="flex aspect-video w-full items-center justify-center rounded-xl bg-muted">
                    <ImageOff
                      className="size-10 text-muted-foreground/30"
                      aria-hidden
                    />
                  </div>
                )}

                {imgCount === 1 && (
                  <div className="group overflow-hidden rounded-xl">
                    <GalleryImage
                      src={fullImageUrls[0]}
                      alt={product.name}
                      preload
                      className="transition duration-500 hover:scale-105 group-hover:brightness-110"
                    />
                  </div>
                )}

                {imgCount === 2 && (
                  <div className="grid grid-cols-2 gap-4">
                    {fullImageUrls.map((img, i) => (
                      <div
                        key={img}
                        className="group overflow-hidden rounded-xl"
                      >
                        <GalleryImage
                          src={img}
                          alt={
                            i === 0
                              ? product.name
                              : `${product.name} photo ${i + 1}`
                          }
                          preload={i === 0}
                          className="transition duration-500 hover:scale-105 group-hover:brightness-110"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {imgCount >= 3 && (
                  <div
                    className={cn(
                      "grid grid-rows-2 gap-4",
                      imgCount === 3 ? "grid-cols-3" : "grid-cols-4"
                    )}
                  >
                    {fullImageUrls.slice(0, 5).map((img, i) => (
                      <div
                        key={img}
                        className={cn(
                          "group overflow-hidden rounded-xl",
                          i === 0 && "col-span-2 row-span-2",
                          i === 3 && imgCount === 4 && "row-span-2"
                        )}
                      >
                        <GalleryImage
                          src={img}
                          alt={
                            i === 0
                              ? product.name
                              : `${product.name} photo ${i + 1}`
                          }
                          preload={i === 0}
                          className="transition duration-500 hover:scale-105 group-hover:brightness-110"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {imgCount > 5 && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="absolute bottom-4 right-4 z-20 rounded-full bg-black/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-black/75"
                  >
                    <Images
                      className="mr-1.5 inline-block size-4"
                      aria-hidden
                    />
                    {t("allPhotos")}
                  </button>
                )}
              </div>

              {/* Mobile snap carousel */}
              <div className="relative md:hidden">
                <div
                  ref={scrollRef}
                  className="flex snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {fullImageUrls.map((img, i) => (
                    <div
                      key={img}
                      className="group relative h-[400px] w-full shrink-0 snap-center overflow-hidden rounded-xl"
                    >
                      <GalleryImage
                        src={img}
                        alt={`${product.name} photo ${i + 1}`}
                        preload={i === 0}
                        fillMode
                        className="transition duration-500 group-hover:brightness-110"
                      />
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => scrollCarousel("prev")}
                  aria-label={t("prevPhoto")}
                  className="absolute left-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollCarousel("next")}
                  aria-label={t("nextPhoto")}
                  className="absolute right-2 top-1/2 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white transition hover:bg-black/70"
                >
                  <ChevronRight className="size-5" />
                </button>
                <div className="absolute bottom-3 left-0 right-0 z-10 flex justify-center gap-1.5">
                  {fullImageUrls.map((_, i) => (
                    <span
                      key={i}
                      className={cn(
                        "size-2 rounded-full",
                        i === mobileIndex
                          ? "bg-accent"
                          : "bg-muted-foreground/30"
                      )}
                    />
                  ))}
                </div>
                {imgCount > 5 && (
                  <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    className="absolute bottom-4 right-4 z-20 rounded-full bg-black/60 px-4 py-2 text-sm font-medium text-white backdrop-blur-sm transition hover:bg-black/75"
                  >
                    <Images
                      className="mr-1.5 inline-block size-4"
                      aria-hidden
                    />
                    {t("allPhotos")}
                  </button>
                )}
              </div>

              {/* Lightbox */}
              <DialogContent className="max-h-[85vh] max-w-4xl overflow-y-auto">
                <DialogHeader>
                  <DialogTitle className="font-heading text-xl font-semibold">
                    {product.name}
                  </DialogTitle>
                </DialogHeader>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                  {fullImageUrls.map((img, i) => (
                    <div
                      key={img}
                      className="overflow-hidden rounded-xl"
                    >
                      <GalleryImage
                        src={img}
                        alt={`${product.name} photo ${i + 1}`}
                      />
                    </div>
                  ))}
                </div>
                <DialogClose className="absolute right-4 top-4">
                  <X className="size-5" />
                </DialogClose>
              </DialogContent>
            </Dialog>
          </section>

          {/* Right column: product info & buy section */}
          <div>
            {product.categoryName && <p className="text-sm text-muted-foreground">{product.categoryName}</p>}
            <h1 className="mt-1 font-heading text-3xl font-semibold md:text-4xl">
              {product.name}
            </h1>
            <p className="num mt-4 text-3xl font-semibold">
              {format.number(product.price, { style: "currency", currency: "EUR" })}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{t("shipping")}</p>
            <p className="mt-5 leading-relaxed text-muted-foreground">
              {product.description}
            </p>

            <Separator className="my-8" />

            <div className="flex items-center gap-4">
              <span className="text-sm text-muted-foreground" id="qty-label">{t("quantity")}</span>
              <div className="flex items-center rounded-full border border-border">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label={t("less")}
                  className="flex size-10 items-center justify-center rounded-l-full disabled:opacity-40"
                >
                  <Minus className="size-4" />
                </button>
                <span className="num w-10 text-center text-sm font-semibold" aria-live="polite" aria-labelledby="qty-label">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(maxQuantity, q + 1))
                  }
                  disabled={quantity >= maxQuantity}
                  aria-label={t("more")}
                  className="flex size-10 items-center justify-center rounded-r-full disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>
            </div>

            {product.stockQuantity !== undefined &&
              product.stockQuantity <= 5 &&
              product.stockQuantity > 0 && (
                <p className="mt-2 text-xs text-gold-ink">
                  {t("lowStock", { count: product.stockQuantity })}
                </p>
              )}

            <Button
              variant="default"
              size="lg"
              className="mt-6 w-full"
              onClick={handleAddToCart}
              disabled={isAuthenticated && (!product.available || product.stockQuantity === 0)}
            >
              <ShoppingCart className="mr-2 size-4" />
              {!isAuthenticated
                ? t("signInToBuy")
                : product.stockQuantity === 0
                  ? t("soldOut")
                  : !product.available
                    ? t("unavailable")
                    : t("add")}
            </Button>

            {product.attributes &&
              Object.keys(product.attributes).length > 0 && (
                <>
                  <Separator className="my-8" />
                  <h2 className="font-heading text-lg font-semibold">{t("details")}</h2>
                  <dl className="mt-4 divide-y divide-border border-y border-border text-sm">
                    {Object.entries(product.attributes).map(([key, value]) => (
                      <div key={key} className="flex justify-between gap-6 py-3">
                        <dt className="text-muted-foreground">{humanizeAttributeKey(key)}</dt>
                        <dd className="text-right font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
