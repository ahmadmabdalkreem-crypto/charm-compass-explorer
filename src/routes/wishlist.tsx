import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Heart, ShoppingCart, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getWishlist, toggleWishlist, addToCart, type WishlistItemDTO } from "@/lib/cart.functions";
import { useLang, formatKWD } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";
import { img } from "@/lib/images";

export const Route = createFileRoute("/wishlist")({
  head: () => ({
    meta: [
      { title: "المفضلة · Wishlist — الروضتين" },
      { name: "description", content: "احفظ منتجات الروضتين المفضلة في حسابك وعُد إليها أو أضفها إلى السلة في أي وقت." },
      { property: "og:title", content: "المفضلة — الروضتين" },
      { property: "og:description", content: "منتجاتك المحفوظة في حسابك لدى الروضتين، جاهزة للعودة إليها وإضافتها إلى السلة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WishlistPage,
});

function WishlistPage() {
  const { lang, t } = useLang();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const getFn = useServerFn(getWishlist);
  const toggleFn = useServerFn(toggleWishlist);
  const addFn = useServerFn(addToCart);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [addingAll, setAddingAll] = useState(false);
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["wishlist", user?.id ?? "anon"],
    queryFn: () => getFn(),
    enabled: !!user,
  });

  async function addOne(item: WishlistItemDTO) {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await addFn({ data: { product_id: item.product_id, quantity: 1 } });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      toast.success(t("أُضيف إلى السلة وبقي محفوظاً في المفضلة", "Added to cart and kept in your wishlist"));
    } catch (error) {
      console.error(error);
      toast.error(t("تعذر إضافة المنتج", "Could not add the product"));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(item: WishlistItemDTO) {
    if (busyId) return;
    setBusyId(item.id);
    try {
      await toggleFn({ data: { product_id: item.product_id } });
      await qc.invalidateQueries({ queryKey: ["wishlist"] });
      toast.success(t("تمت الإزالة من المفضلة", "Removed from your wishlist"));
    } catch (error) {
      console.error(error);
      toast.error(t("تعذر إزالة المنتج", "Could not remove the product"));
    } finally {
      setBusyId(null);
    }
  }

  async function addAllToCart() {
    if (!items.length || addingAll) return;
    setAddingAll(true);
    try {
      await Promise.all(items.map((item) => addFn({ data: { product_id: item.product_id, quantity: 1 } })));
      await qc.invalidateQueries({ queryKey: ["cart"] });
      toast.success(t("تمت إضافة كل المنتجات المحفوظة إلى السلة", "All saved products were added to your cart"));
    } catch (error) {
      console.error(error);
      toast.error(t("تعذر إضافة بعض المنتجات", "Some products could not be added"));
    } finally {
      setAddingAll(false);
    }
  }

  if (loading) {
    return <div className="container-page py-24 text-center text-muted-foreground">{t("جارٍ تحميل حسابك…", "Loading your account…")}</div>;
  }

  if (!user) {
    return (
      <div className="container-page py-24 text-center">
        <Heart className="mx-auto h-11 w-11 text-gold" />
        <h1 className="mt-5 font-display text-3xl">{t("احفظ منتجاتك المفضلة", "Save your favorite products")}</h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted-foreground">{t("سجّل الدخول لتبقى قائمتك محفوظة في حسابك وتعود إليها من أي جهاز.", "Sign in to keep your wishlist saved to your account and return to it from any device.")}</p>
        <Link to="/auth" search={{ redirect: "/wishlist" }} className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("تسجيل الدخول", "Sign in")}</Link>
      </div>
    );
  }

  return (
    <section className="container-page py-10 md:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-gold"><Heart className="h-4 w-4" /> {t("قائمتك المحفوظة", "Your saved list")}</div>
          <h1 className="mt-2 font-display text-4xl">{t("المفضلة", "Wishlist")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{items.length} {t("منتج محفوظ في حسابك", "saved products in your account")}</p>
        </div>
        {items.length > 0 && (
          <button onClick={addAllToCart} disabled={addingAll || !!busyId} className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-2.5 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60">
            <ShoppingCart className="h-4 w-4" /> {addingAll ? t("جارٍ الإضافة…", "Adding…") : t("أضف الكل إلى السلة", "Add all to cart")}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-muted-foreground">{t("جارٍ تحميل منتجاتك المحفوظة…", "Loading your saved products…")}</div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-border/60 bg-card/40 px-6 py-16 text-center">
          <Heart className="mx-auto h-10 w-10 text-gold" />
          <h2 className="mt-4 text-2xl">{t("قائمتك بانتظار اختياراتك", "Your saved list is waiting")}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">{t("اضغط رمز القلب بجانب أي منتج لحفظه هنا والعودة إليه لاحقاً.", "Select the heart beside any product to save it here and return later.")}</p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("استكشف المنتجات", "Explore products")}</Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => {
            const product = item.product;
            const name = lang === "ar" ? product.name_ar : product.name_en;
            const discount = product.compare_at_fils ? Math.round((1 - product.price_fils / product.compare_at_fils) * 100) : 0;
            return (
              <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card/40">
                <Link to="/products/$slug" params={{ slug: product.slug }} className="relative block overflow-hidden bg-background">
                  <img src={img(product.image_key)} alt={name} className="aspect-square w-full object-cover transition duration-500 hover:scale-105" width={512} height={512} />
                  {discount > 0 && <span className="absolute top-3 start-3 rounded-md bg-gold px-2 py-1 text-xs font-bold text-gold-foreground">-{discount}%</span>}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <Link to="/products/$slug" params={{ slug: product.slug }} className="text-sm font-semibold leading-6 hover:text-gold">{name}</Link>
                  <div className="mt-2 flex flex-wrap items-baseline gap-2">
                    <span className="font-bold">{formatKWD(product.price_fils, lang)}</span>
                    {product.compare_at_fils && <span className="text-xs text-muted-foreground line-through">{formatKWD(product.compare_at_fils, lang)}</span>}
                  </div>
                  <div className="mt-auto flex gap-2 pt-4">
                    <button onClick={() => addOne(item)} disabled={busyId === item.id || addingAll} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-foreground px-3 py-2.5 text-xs font-semibold text-background transition hover:bg-gold hover:text-gold-foreground disabled:opacity-60">
                      <ShoppingCart className="h-3.5 w-3.5" /> {t("أضف للسلة", "Add to cart")}
                    </button>
                    <button onClick={() => remove(item)} disabled={busyId === item.id || addingAll} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60" aria-label={t("إزالة من المفضلة", "Remove from wishlist")}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
