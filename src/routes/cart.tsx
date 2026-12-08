import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2, Trash2, Truck, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useLang, formatKWD } from "@/lib/i18n";
import { useCart, type CartLine } from "@/hooks/use-cart";
import { img } from "@/lib/images";
import { FREE_DELIVERY_THRESHOLD_FILS } from "@/lib/order-pricing";
import { ShoppingSteps } from "@/components/site/ShoppingSteps";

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
  const { lines, count, loading, subtotal, delivery, isGuest, setQty, remove } = useCart();
  const [busyLine, setBusyLine] = useState<string | null>(null);

  async function mutateLine(line: CartLine, action: () => Promise<unknown>, failureMessage: string) {
    if (busyLine) return;
    setBusyLine(line.key);
    try {
      await action();
    } catch {
      toast.error(failureMessage);
    } finally {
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

  const freeShipping = delivery === 0;

  return (
    <div className="container-page py-8 sm:py-12">
      <ShoppingSteps current="cart" />
      <div className="flex items-center justify-between gap-3">
        <div><h1 className="font-display text-3xl sm:text-4xl">{t("سلة التسوق", "Your cart")}</h1>
          {!!lines.length && <p className="mt-2 text-sm text-muted-foreground">{t(`${count} قطعة في سلتك`, `${count} items in your cart`)}</p>}
        </div>
        <Link to="/products" className="inline-flex min-h-11 shrink-0 items-center gap-2 text-xs font-medium text-gold hover:underline"><ShoppingBag className="h-4 w-4" />{t("متابعة التسوّق", "Keep shopping")}</Link>
      </div>
      {!lines.length ? (
        <div className="mt-10 rounded-2xl border border-border p-10 text-center">
          <p className="text-muted-foreground">{t("سلتك فارغة", "Your cart is empty")}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            {t(
              "تسوّق بدون حساب — نحتفظ بسلتك في هذا المتصفح حتى تُكمل الطلب.",
              "Shop without an account — we keep your cart in this browser until you check out.",
            )}
          </p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background">
            {t("تسوّق الآن", "Shop now")}
          </Link>
          <div className="mt-4">
            <Link to="/auth" search={{ redirect: "/cart" }} className="text-xs text-muted-foreground underline hover:text-foreground">
              {t("لديك حساب؟ سجّل الدخول", "Have an account? Sign in")}
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-3">
            {lines.map((l) => (
              <div key={l.key} className="grid grid-cols-[5rem_minmax(0,1fr)_2.75rem] items-center gap-3 rounded-2xl border border-border/60 bg-card/40 p-4">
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
                      l,
                      () => remove(l),
                      t("تعذر حذف المنتج. حاول مرة أخرى.", "Could not remove this item. Please try again."),
                    )
                  }
                  disabled={busyLine === l.key}
                  className="grid h-11 w-11 place-items-center rounded-full text-muted-foreground hover:bg-destructive/20 hover:text-destructive disabled:opacity-50"
                  aria-label={t("حذف", "Remove")}
                >
                  {busyLine === l.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
                <div className="col-span-2 col-start-2 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-full border border-border">
                    <button
                      disabled={l.quantity <= 1 || busyLine === l.key}
                      onClick={() =>
                        mutateLine(
                          l,
                          () => setQty(l, l.quantity - 1),
                          t("تعذر تحديث الكمية. حاول مرة أخرى.", "Could not update the quantity. Please try again."),
                        )
                      }
                      className="grid h-11 w-11 place-items-center disabled:opacity-40"
                      aria-label={t("تقليل الكمية", "Decrease quantity")}
                    >−</button>
                    <span className="w-7 text-center text-sm" aria-live="polite">{l.quantity}</span>
                    <button
                      disabled={busyLine === l.key}
                      onClick={() =>
                        mutateLine(
                          l,
                          () => setQty(l, l.quantity + 1),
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
          <div className="h-fit rounded-2xl border border-border/60 bg-card p-5 sm:p-6 lg:sticky lg:top-32">
            <h2 className="text-lg font-semibold">{t("ملخص الطلب", "Order summary")}</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("المجموع الفرعي", "Subtotal")}</dt>
                <dd>{formatKWD(subtotal, lang)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t("التوصيل", "Delivery")}</dt>
                <dd>{freeShipping ? t("مجاني", "Free") : formatKWD(delivery, lang)}</dd>
              </div>
              <div className="mt-3 border-t border-border pt-3 flex justify-between text-base font-bold">
                <dt>{t("الإجمالي", "Total")}</dt>
                <dd>{formatKWD(subtotal + delivery, lang)}</dd>
              </div>
            </dl>
            <div className="mt-5 rounded-xl bg-accent/50 p-3">
              <p className="flex items-start gap-2 text-xs leading-5 text-accent-foreground"><Truck className="mt-0.5 h-4 w-4 shrink-0" />{freeShipping ? t("طلبك مؤهل للتوصيل المجاني", "Your order qualifies for free delivery") : t(`أضف ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - subtotal, lang)} للحصول على توصيل مجاني`, `Add ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - subtotal, lang)} for free delivery`)}</p>
              <div role="progressbar" aria-label={t("التقدم نحو التوصيل المجاني", "Progress toward free delivery")} aria-valuemin={0} aria-valuemax={FREE_DELIVERY_THRESHOLD_FILS} aria-valuenow={Math.min(subtotal, FREE_DELIVERY_THRESHOLD_FILS)} className="mt-3 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full rounded-full bg-gold transition-all motion-reduce:transition-none" style={{ width: `${Math.min(100, subtotal / FREE_DELIVERY_THRESHOLD_FILS * 100)}%` }} /></div>
            </div>
            <Link to="/checkout" className="mt-6 block w-full rounded-full bg-gold px-6 py-3 text-center text-sm font-semibold text-gold-foreground hover:opacity-90">
              {t("إكمال الطلب", "Proceed to checkout")}
            </Link>
            {isGuest && (
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                {t(
                  "لا حاجة لحساب لإكمال الطلب. يمكنك تسجيل الدخول لاحقًا لمتابعة طلباتك.",
                  "No account needed to check out. You can sign in later to track your orders.",
                )}
              </p>
            )}
          </div>
        </div>
      )}
      {!!lines.length && (
        <>
          <div className="h-20 lg:hidden" aria-hidden="true" />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-lg lg:hidden">
            <div className="flex items-center gap-3">
              <div className="min-w-0 text-xs">
                <div className="text-muted-foreground">{t("الإجمالي", "Total")}</div>
                <div className="truncate text-base font-bold text-gold">{formatKWD(subtotal + delivery, lang)}</div>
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
