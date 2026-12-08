import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Heart, Loader2, ShoppingCart, ShieldCheck, Recycle, Truck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getProduct, listProducts } from "@/lib/catalog.functions";
import { addToCart, getWishlist, toggleWishlist } from "@/lib/cart.functions";
import { ensureCustomerSession } from "@/lib/guest-session";
import { ProductCard } from "@/components/site/ProductCard";
import { useLang, formatKWD } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";
import { img } from "@/lib/images";

const productQO = (slug: string) =>
  queryOptions({ queryKey: ["product", slug], queryFn: () => getProduct({ data: { slug } }) });
const relatedQO = (brand: string) =>
  queryOptions({
    queryKey: ["products", { brand, limit: 4 }],
    queryFn: () => listProducts({ data: { brand, limit: 4 } }),
  });

export const Route = createFileRoute("/products/$slug")({
  loader: async ({ context, params }) => {
    const p = await context.queryClient.ensureQueryData(productQO(params.slug));
    if (!p) throw notFound();
    await context.queryClient.ensureQueryData(relatedQO(p.brand_slug));
    return p;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name_ar} · ${loaderData.name_en} — الروضتين` },
          { name: "description", content: loaderData.description_ar ?? loaderData.description_en ?? "" },
          { property: "og:title", content: loaderData.name_ar },
          { property: "og:description", content: loaderData.description_en ?? "" },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "المنتج غير موجود · Product not found" }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
  notFoundComponent: () => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">لم نعثر على هذا المنتج · Product not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        قد يكون المنتج غير متوفر أو تم تغيير رابطه. · This product may be unavailable or its link changed.
      </p>
      <Link to="/products" className="mt-5 inline-block rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10">
        تصفح كل المنتجات · Browse products
      </Link>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">تعذر تحميل المنتج · Could not load this product</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
      <button
        onClick={reset}
        className="mt-5 rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10"
      >
        إعادة المحاولة · Try again
      </button>
    </div>
  ),
});

function ProductPage() {
  const { slug } = Route.useParams();
  const { lang, t } = useLang();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const getProductFn = useServerFn(getProduct);
  const listProductsFn = useServerFn(listProducts);
  const addFn = useServerFn(addToCart);
  const wishFn = useServerFn(toggleWishlist);
  const getWishlistFn = useServerFn(getWishlist);
  const [qty, setQty] = useState(1);
  const [wishBusy, setWishBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const { data: wishlist = [] } = useQuery({
    queryKey: ["wishlist", user?.id ?? "anon"],
    queryFn: () => getWishlistFn(),
    enabled: !!user,
  });

  const { data: product } = useSuspenseQuery({ ...productQO(slug), queryFn: () => getProductFn({ data: { slug } }) });
  const brandSlug = product?.brand_slug ?? "";
  const { data: related } = useSuspenseQuery({
    ...relatedQO(brandSlug),
    queryFn: () => listProductsFn({ data: brandSlug ? { brand: brandSlug, limit: 4 } : { limit: 4 } }),
  });
  if (!product) return null;

  const isSaved = wishlist.some((item) => item.product_id === product.id);
  const discount = product.compare_at_fils
    ? Math.round((1 - product.price_fils / product.compare_at_fils) * 100)
    : 0;

  async function onAdd() {
    if (!user) {
      const guest = await ensureCustomerSession();
      if (!guest.ok) {
        const redirect = window.location.pathname + window.location.search;
        toast(t("سجّل دخولك لحفظ السلة", "Sign in to save your cart"), {
          action: {
            label: t("تسجيل الدخول", "Sign in"),
            onClick: () => navigate({ to: "/auth", search: { redirect } }),
          },
        });
        return;
      }
    }
    if (adding) return;
    setAdding(true);
    try {
      await addFn({ data: { product_id: product!.id, quantity: qty } });
      qc.invalidateQueries({ queryKey: ["cart"] });
      toast.success(t("أُضيف إلى السلة", "Added to cart"), {
        action: { label: t("عرض السلة", "View cart"), onClick: () => navigate({ to: "/cart" }) },
      });
    } catch {
      toast.error(t("تعذر إضافة المنتج. حاول مرة أخرى.", "Could not add this item. Please try again."));
    } finally {
      setAdding(false);
    }
  }
  async function onWish() {
    if (!user) {
      const guest = await ensureCustomerSession();
      if (!guest.ok) {
        const redirect = window.location.pathname + window.location.search;
        toast(t("سجّل دخولك لحفظ المنتج في المفضلة", "Sign in to save this product to your wishlist"), {
          action: {
            label: t("تسجيل الدخول", "Sign in"),
            onClick: () => navigate({ to: "/auth", search: { redirect } }),
          },
        });
        return;
      }
    }
    if (wishBusy) return;
    setWishBusy(true);
    try {
      const result = await wishFn({ data: { product_id: product!.id } });
      await qc.invalidateQueries({ queryKey: ["wishlist"] });
      toast.success(result.in ? t("تم الحفظ في المفضلة", "Saved to your wishlist") : t("تمت الإزالة من المفضلة", "Removed from your wishlist"));
    } catch {
      toast.error(t("تعذر تحديث المفضلة. حاول مرة أخرى.", "Could not update your wishlist. Please try again."));
    } finally {
      setWishBusy(false);
    }
  }

  return (
    <>
      <section className="container-page py-6 sm:py-10">
        <nav className="mb-6 text-xs text-muted-foreground sm:mb-8">
          <Link to="/" className="hover:text-foreground">{t("الرئيسية", "Home")}</Link>
          <span className="mx-2">/</span>
          <Link to="/products" className="hover:text-foreground">{t("المنتجات", "Products")}</Link>
          <span className="mx-2">/</span>
          <Link to="/brands/$brand" params={{ brand: product.brand_slug }} className="hover:text-foreground">
            {lang === "ar" ? product.brand_name_ar : product.brand_name_en}
          </Link>
        </nav>

        <div className="grid gap-10 md:grid-cols-2">
          <div className="relative self-start overflow-hidden rounded-3xl border border-border bg-product-surface md:sticky md:top-32">
            <img
              src={img(product.image_key)}
              alt={lang === "ar" ? product.name_ar : product.name_en}
              className="aspect-square w-full object-cover"
              width={1024}
              height={1024}
            />
            {discount > 0 && (
              <span className="absolute top-4 start-4 rounded-md bg-gold px-3 py-1.5 text-sm font-bold text-gold-foreground">
                -{discount}%
              </span>
            )}
          </div>
          <div>
            <div className="text-xs uppercase tracking-widest text-gold">
              {lang === "ar" ? product.brand_name_ar : product.brand_name_en}
            </div>
            <h1 className="mt-3 font-display text-3xl md:text-5xl">
              {lang === "ar" ? product.name_ar : product.name_en}
            </h1>
            {(product.size_ar || product.size_en) && (
              <div className="mt-2 text-sm text-muted-foreground">
                {lang === "ar" ? product.size_ar : product.size_en}
              </div>
            )}
            <div className="mt-6 flex items-baseline gap-3">
              <span className="text-3xl font-bold">{formatKWD(product.price_fils, lang)}</span>
              {product.compare_at_fils && (
                <span className="text-lg text-muted-foreground line-through">
                  {formatKWD(product.compare_at_fils, lang)}
                </span>
              )}
            </div>
            {product.description_ar || product.description_en ? (
              <p className="mt-6 text-sm leading-relaxed text-muted-foreground md:text-base">
                {lang === "ar" ? product.description_ar : product.description_en}
              </p>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-full border border-border">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-11 w-11 place-items-center text-lg" aria-label={t("تقليل الكمية", "Decrease quantity")}>−</button>
                <span className="w-9 text-center text-sm font-semibold">{qty}</span>
                <button onClick={() => setQty((q) => q + 1)} className="grid h-11 w-11 place-items-center text-lg" aria-label={t("زيادة الكمية", "Increase quantity")}>+</button>
              </div>
              <button
                onClick={onWish}
                disabled={wishBusy}
                aria-pressed={isSaved}
                className={`order-2 grid h-11 w-11 shrink-0 place-items-center rounded-full border transition disabled:opacity-60 sm:order-none ${isSaved ? "border-gold bg-gold text-gold-foreground" : "border-border hover:bg-card"}`}
                aria-label={isSaved ? t("إزالة من المفضلة", "Remove from wishlist") : t("أضف للمفضلة", "Add to wishlist")}
              >
                <Heart className={"h-5 w-5 " + (isSaved ? "fill-current" : "")} />
              </button>
              <button
                onClick={onAdd}
                disabled={adding}
                aria-busy={adding}
                className="order-3 inline-flex min-h-11 flex-1 basis-full items-center justify-center gap-2 rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background transition hover:bg-gold hover:text-gold-foreground disabled:opacity-60 sm:order-none sm:basis-auto"
              >
                {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
                {adding ? t("جارٍ الإضافة…", "Adding…") : t("أضف إلى السلة", "Add to cart")}
              </button>
            </div>

            <div className="mt-10 grid gap-4 rounded-2xl border border-border/60 bg-card/40 p-5 text-sm">
              <div className="flex items-center gap-3">
                <Truck className="h-4 w-4 text-gold" />
                {t("توصيل مجاني للطلبات فوق 20 د.ك", "Free delivery on orders over 20 KWD")}
              </div>
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 text-gold" />
                {t("معتمد NSF و ISO 22000", "NSF and ISO 22000 certified")}
              </div>
              <div className="flex items-center gap-3">
                <Recycle className="h-4 w-4 text-gold" />
                {t("عبوة قابلة للتدوير 100%", "100% recyclable packaging")}
              </div>
            </div>
          </div>
        </div>
      </section>

      {related.length > 1 && (
        <section className="container-page py-12 sm:py-16">
          <h2 className="mb-6 text-2xl md:text-3xl">{t("قد يعجبك أيضًا", "You may also like")}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.filter((r) => r.id !== product.id).slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      <div className="h-20 lg:hidden" aria-hidden="true" />
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-lg lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 text-xs">
            <div className="text-muted-foreground">{t("السعر", "Price")}</div>
            <div className="truncate text-base font-bold text-gold">{formatKWD(product.price_fils * qty, lang)}</div>
          </div>
          <button
            onClick={onAdd}
            disabled={adding}
            aria-busy={adding}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-4 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60"
          >
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
            {adding ? t("جارٍ الإضافة…", "Adding…") : t("أضف إلى السلة", "Add to cart")}
          </button>
        </div>
      </div>
    </>
  );
}
