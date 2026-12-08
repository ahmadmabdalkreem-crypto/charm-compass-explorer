import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getCart, removeFromCart, updateCartQty } from "@/lib/cart.functions";
import { useLang, formatKWD } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";
import { img } from "@/lib/images";
import { calculateDeliveryFils, FREE_DELIVERY_THRESHOLD_FILS } from "@/lib/order-pricing";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "سلة التسوق · Cart — الروضتين" },
      { name: "description", content: "راجع منتجاتك في السلة وأكمل الطلب." },
      { property: "og:title", content: "سلة التسوق · Cart — الروضتين" },
      { property: "og:description", content: "راجع منتجاتك في السلة وأكمل الطلب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { lang, t } = useLang();
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const getCartFn = useServerFn(getCart);
  const updFn = useServerFn(updateCartQty);
  const rmFn = useServerFn(removeFromCart);

  const { data: cart, isLoading } = useQuery({
    queryKey: ["cart", user?.id ?? "anon"],
    queryFn: () => getCartFn(),
    enabled: !!user,
  });
  const [busyLine, setBusyLine] = useState<string | null>(null);

  async function mutateLine(id: string, action: () => Promise<unknown>, failureMessage: string) {
    if (busyLine) return;
    setBusyLine(id);
    try {
      await action();
    } catch {
      toast.error(failureMessage);
    } finally {
      await qc.invalidateQueries({ queryKey: ["cart"] });
      setBusyLine(null);
    }
  }

  if (loading) {
    return (
      <div className="container-page py-24 text-center text-muted-foreground">
        {t("جارٍ تحميل سلتك…", "Loading your cart…")}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container-page py-24 text-center">
        <h1 className="font-display text-3xl">{t("سلتك فارغة", "Your cart is empty")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "أضف منتجاتك للمتابعة، وسنحفظ سلتك تلقائيًا.",
            "Add your items to continue — your cart is saved automatically.",
          )}
        </p>
        <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-6 py-3 text-sm font-semibold text-gold-foreground">
          {t("تصفح المنتجات", "Browse products")}
        </Link>
        <div className="mt-4">
          <Link to="/auth" search={{ redirect: "/cart" }} className="text-xs text-muted-foreground underline hover:text-foreground">
            {t("لديك حساب؟ سجّل الدخول", "Have an account? Sign in")}
          </Link>
        </div>
      </div>
    );
  }

  const total = cart?.reduce((s, l) => s + l.product.price_fils * l.quantity, 0) ?? 0;
  const delivery = calculateDeliveryFils(total);
  const freeShipping = delivery === 0;

  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="font-display text-4xl">{t("سلة التسوق", "Your cart")}</h1>
      {isLoading ? (
        <div className="mt-10 text-muted-foreground">{t("جاري التحميل...", "Loading...")}</div>
      ) : !cart?.length ? (
        <div className="mt-10 rounded-2xl border border-border p-10 text-center">
          <p className="text-muted-foreground">{t("سلتك فارغة", "Your cart is empty")}</p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background">
            {t("تسوّق الآن", "Shop now")}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {cart.map((l) => (
              <div key={l.id} className="grid grid-cols-[5rem_minmax(0,1fr)_2.75rem] items-center gap-3 rounded-2xl border border-border/60 bg-card/40 p-4">
                <Link to="/products/$slug" params={{ slug: l.product.slug }} className="row-span-2 h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-background">
                  <img src={img(l.product.image_key)} alt={lang === "ar" ? l.product.name_ar : l.product.name_en} className="h-full w-full object-cover" width={80} height={80} />
                </Link>
                <div className="min-w-0">
                  <Link to="/products/$slug" params={{ slug: l.product.slug }} className="block text-sm font-semibold leading-6 hover:text-gold">
                    {lang === "ar" ? l.product.name_ar : l.product.name_en}
                  </Link>
                  <div className="mt-0.5 text-xs text-muted-foreground">{lang === "ar" ? l.product.size_ar : l.product.size_en}</div>
                  <div className="mt-1 text-sm font-semibold">{formatKWD(l.product.price_fils, lang)}</div>
                </div>
                <button
                  onClick={() =>
                    mutateLine(
                      l.id,
                      () => rmFn({ data: { id: l.id } }),
                      t("تعذر حذف المنتج. حاول مرة أخرى.", "Could not remove this item. Please try again."),
                    )
                  }
                  disabled={busyLine === l.id}
                  className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:bg-destructive/20 hover:text-destructive disabled:opacity-50"
                  aria-label={t("حذف", "Remove")}
                >
                  {busyLine === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
                <div className="col-span-2 col-start-2 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-full border border-border">
                    <button
                      disabled={l.quantity <= 1 || busyLine === l.id}
                      onClick={() =>
                        mutateLine(
                          l.id,
                          () => updFn({ data: { id: l.id, quantity: l.quantity - 1 } }),
                          t("تعذر تحديث الكمية. حاول مرة أخرى.", "Could not update the quantity. Please try again."),
                        )
                      }
                      className="grid h-11 w-11 place-items-center disabled:opacity-40"
                      aria-label={t("تقليل الكمية", "Decrease quantity")}
                    >−</button>
                    <span className="w-7 text-center text-sm" aria-live="polite">{l.quantity}</span>
                    <button
                      disabled={busyLine === l.id}
                      onClick={() =>
                        mutateLine(
                          l.id,
                          () => updFn({ data: { id: l.id, quantity: l.quantity + 1 } }),
                          t("تعذر تحديث الكمية. حاول مرة أخرى.", "Could not update the quantity. Please try again."),
                        )
                      }
                      className="grid h-11 w-11 place-items-center disabled:opacity-40"
                      aria-label={t("زيادة الكمية", "Increase quantity")}
                    >+</button>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatKWD(l.product.price_fils * l.quantity, lang)}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="h-fit rounded-2xl border border-border/60 bg-card/40 p-6">
            <h2 className="text-lg font-semibold">{t("ملخص الطلب", "Order summary")}</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("المجموع الفرعي", "Subtotal")}</dt>
                <dd>{formatKWD(total, lang)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("التوصيل", "Delivery")}</dt>
                <dd>{freeShipping ? t("مجاني", "Free") : formatKWD(delivery, lang)}</dd>
              </div>
              <div className="mt-3 border-t border-border pt-3 flex justify-between text-base font-bold">
                <dt>{t("الإجمالي", "Total")}</dt>
                <dd>{formatKWD(total + delivery, lang)}</dd>
              </div>
            </dl>
            {!freeShipping && (
              <p className="mt-3 text-xs text-muted-foreground">
                {t(`أضف ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - total, lang)} للحصول على توصيل مجاني`, `Add ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - total, lang)} for free delivery`)}
              </p>
            )}
            <Link to="/checkout" className="mt-6 block w-full rounded-full bg-gold px-6 py-3 text-center text-sm font-semibold text-gold-foreground hover:opacity-90">
              {t("إكمال الطلب", "Proceed to checkout")}
            </Link>
          </div>
        </div>
      )}
      {!!cart?.length && (
        <>
          <div className="h-20 lg:hidden" aria-hidden="true" />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-lg lg:hidden">
            <div className="flex items-center gap-3">
              <div className="min-w-0 text-xs">
                <div className="text-muted-foreground">{t("الإجمالي", "Total")}</div>
                <div className="truncate text-base font-bold text-gold">{formatKWD(total + delivery, lang)}</div>
              </div>
              <Link to="/checkout" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-gold px-4 text-sm font-semibold text-gold-foreground hover:opacity-90">
                {t("إكمال الطلب", "Proceed to checkout")}
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
