import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Heart, Loader2, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLang, formatKWD } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";
import { img } from "@/lib/images";
import { getWishlist, toggleWishlist } from "@/lib/cart.functions";
import { ensureCustomerSession } from "@/lib/guest-session";
import { useCart } from "@/hooks/use-cart";
import type { ProductDTO } from "@/lib/catalog.functions";

export function ProductCard({ product }: { product: ProductDTO }) {
  const { lang, t } = useLang();
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const wishFn = useServerFn(toggleWishlist);
  const getWishlistFn = useServerFn(getWishlist);
  const { add, lines } = useCart();
  const [wishBusy, setWishBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const { data: wishlist = [] } = useQuery({
    queryKey: ["wishlist", user?.id ?? "anon"],
    queryFn: () => getWishlistFn(),
    enabled: !!user,
  });
  const isSaved = wishlist.some((item) => item.product_id === product.id);
  const name = lang === "ar" ? product.name_ar : product.name_en;
  const quantityInCart = lines.find((line) => line.product_id === product.id)?.quantity ?? 0;
  const size = lang === "ar" ? product.size_ar : product.size_en;

  const discount = product.compare_at_fils
    ? Math.round((1 - product.price_fils / product.compare_at_fils) * 100)
    : 0;

  function promptSignIn(message: string) {
    const redirect =
      typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
    toast(message, {
      action: {
        label: t("تسجيل الدخول", "Sign in"),
        onClick: () => navigate({ to: "/auth", search: { redirect } }),
      },
    });
  }

  async function onAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (adding) return;
    setAdding(true);
    try {
      await add(product, 1);
      qc.invalidateQueries({ queryKey: ["cart"] });
      toast.success(t("أُضيف إلى السلة", "Added to cart"), {
        action: { label: t("عرض السلة", "View cart"), onClick: () => navigate({ to: "/cart" }) },
      });
    } catch {
      toast.error(
        t("تعذر إضافة المنتج إلى السلة. حاول مرة أخرى.", "Could not add this item to your cart. Please try again."),
      );
    } finally {
      setAdding(false);
    }
  }

  async function onWish(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      const guest = await ensureCustomerSession();
      if (!guest.ok) {
        promptSignIn(
          t("سجّل دخولك لحفظ هذا المنتج في المفضلة", "Sign in to save this product to your wishlist"),
        );
        return;
      }
    }
    if (wishBusy) return;
    setWishBusy(true);
    try {
      const result = await wishFn({ data: { product_id: product.id } });
      await qc.invalidateQueries({ queryKey: ["wishlist"] });
      toast.success(
        result.in
          ? t("تم الحفظ في المفضلة", "Saved to your wishlist")
          : t("تمت الإزالة من المفضلة", "Removed from your wishlist"),
      );
    } catch {
      toast.error(t("تعذر تحديث المفضلة. حاول مرة أخرى.", "Could not update your wishlist. Please try again."));
    } finally {
      setWishBusy(false);
    }
  }

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card transition hover:-translate-y-0.5 hover:border-gold/40 hover:shadow-lg">
      {/* One accessible link covers the card; buttons above it stay individually focusable. */}
      <Link
        to="/products/$slug"
        params={{ slug: product.slug }}
        aria-label={name}
        className="absolute inset-0 z-[1] rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 focus-visible:ring-inset"
      />
      <div className="relative aspect-square overflow-hidden bg-product-surface">
        <img
          src={img(product.image_key)}
          alt={name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          loading="lazy"
          width={512}
          height={512}
        />
        {discount > 0 && (
          <span className="absolute top-3 start-3 rounded-md bg-gold px-2 py-1 text-xs font-bold text-gold-foreground">
            -{discount}%
          </span>
        )}
        {product.is_featured && (
          <span className="absolute top-3 end-3 rounded-md bg-background/80 px-2 py-1 text-[10px] font-medium uppercase tracking-wider backdrop-blur">
            {t("مميز", "Featured")}
          </span>
        )}
        <button
          onClick={onWish}
          disabled={wishBusy}
          aria-pressed={isSaved}
          aria-busy={wishBusy}
          className={`absolute bottom-3 end-3 z-10 grid h-11 w-11 place-items-center rounded-full backdrop-blur transition disabled:opacity-60 ${isSaved ? "bg-gold text-gold-foreground hover:bg-gold/90" : "bg-background/80 hover:bg-background"}`}
          aria-label={isSaved ? t("إزالة من المفضلة", "Remove from wishlist") : t("أضف للمفضلة", "Add to wishlist")}
        >
          <Heart className={"h-4 w-4 " + (isSaved ? "fill-current" : "")} />
        </button>
      </div>
      <div className="relative flex flex-1 flex-col p-3 sm:p-4">
        <div className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
          {lang === "ar" ? product.brand_name_ar : product.brand_name_en}
        </div>
        <h3 className="mt-1 text-sm font-semibold leading-snug">{name}</h3>
        {size && <p className="mt-1 text-xs leading-5 text-muted-foreground">{size}</p>}
        <div className="mt-3 flex flex-1 flex-col justify-end gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <div className="text-base font-bold text-foreground">{formatKWD(product.price_fils, lang)}</div>
            {product.compare_at_fils && (
              <div className="text-xs text-muted-foreground line-through">
                {formatKWD(product.compare_at_fils, lang)}
              </div>
            )}
          </div>
          <button
            onClick={onAdd}
            disabled={adding}
            aria-busy={adding}
            className="z-10 inline-flex min-h-11 w-full items-center justify-center gap-1 rounded-lg bg-foreground px-3 py-2 text-xs font-semibold text-background transition hover:bg-gold hover:text-gold-foreground disabled:opacity-60 sm:w-auto"
          >
            {adding ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Plus className="h-3.5 w-3.5" />
            )}
            {adding ? t("جارٍ الإضافة…", "Adding…") : t("أضف", "Add")}
          </button>
        </div>
        {quantityInCart > 0 && <Link to="/cart" className="relative z-10 mt-3 inline-flex min-h-8 items-center justify-center gap-1 rounded-lg bg-accent px-2 text-xs font-medium text-accent-foreground hover:underline" aria-live="polite">{t(`${quantityInCart} في السلة · عرض السلة`, `${quantityInCart} in cart · View cart`)}</Link>}
      </div>
    </article>
  );
}
