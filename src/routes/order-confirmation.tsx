import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock3, Package, ArrowLeft, MapPin } from "lucide-react";
import { z } from "zod";
import { useOrderWatch } from "@/lib/use-order-watch";
import { isAwaitingVerification, orderPaymentBrand, splitOrderNotes } from "@/lib/order-payment";
import { useLang, formatKWD } from "@/lib/i18n";

export const Route = createFileRoute("/order-confirmation")({
  validateSearch: z.object({ id: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "حالة طلبك — الروضتين" },
      { name: "description", content: "تفاصيل طلبك من الروضتين وحالة التوصيل." },
      { property: "og:title", content: "حالة طلبك — الروضتين" },
      { property: "og:description", content: "تفاصيل طلبك من الروضتين وحالة التوصيل." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrderConfirmationPage,
});

function OrderConfirmationPage() {
  const { id } = Route.useSearch();
  const { lang, t } = useLang();
  const { order, user, hydrated, authLoading, isLoading, statusError, guestOrder } = useOrderWatch(id ?? "");

  if (!hydrated || authLoading || (user && isLoading)) {
    return <div className="container-page py-24 text-center text-muted-foreground">{t("جارٍ تحميل تفاصيل طلبك…", "Loading your order…")}</div>;
  }

  if (!order) {
    if (!user) {
      return (
        <div className="container-page py-24 text-center">
          <h1 className="font-display text-3xl">{t("لم نعثر على هذا الطلب", "We could not find this order")}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t(
              "افتح هذا الطلب من نفس النافذة التي أتممت فيها الشراء، أو سجّل الدخول لعرض طلباتك.",
              "Open this order from the same window you checked out in, or sign in to see your orders.",
            )}
          </p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("متابعة التسوق", "Continue shopping")}</Link>
        </div>
      );
    }
    return (
      <div className="container-page py-24 text-center">
        <h1 className="font-display text-3xl">{t("لم نعثر على هذا الطلب", "We could not find this order")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("تحقق من الرابط أو عُد إلى متابعة التسوق.", "Check the link or return to the shop.")}</p>
        <Link to="/products" className="mt-6 inline-block rounded-full border border-border px-7 py-3 text-sm">{t("متابعة التسوق", "Continue shopping")}</Link>
      </div>
    );
  }

  const { customerNotes } = splitOrderNotes(order.notes);
  const awaitingVerification = isAwaitingVerification(order);

  return (
    <section className="container-page py-12 md:py-20">
      <div className="mx-auto max-w-3xl rounded-3xl border border-border/60 bg-card/40 p-6 md:p-10">
        <div className="text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-gold/15 text-gold">{awaitingVerification ? <Clock3 className="h-10 w-10" /> : <CheckCircle2 className="h-10 w-10" />}</div>
          <h1 className="mt-6 font-display text-3xl text-gold">
            {awaitingVerification
              ? t("بانتظار التحقق", "Awaiting verification")
              : t("تم استلام طلبك!", "Your order is confirmed!")}
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground">
            {awaitingVerification
              ? t("سنتحقق من الدفع ونؤكد طلبك هاتفيًا. لم يتم خصم أي مبلغ حتى الآن.", "We will verify the payment and confirm your order by phone. No amount has been charged yet.")
              : t("شكرًا لك. سنجهّز طلبك ونتواصل معك لتأكيد موعد التوصيل.", "Thank you. We will prepare your order and contact you to confirm delivery.")}
          </p>
        </div>

        <div className="mt-8 grid gap-3 rounded-2xl bg-background/45 p-5 text-sm sm:grid-cols-2">
          <div><div className="text-xs text-muted-foreground">{t("رقم الطلب", "Order number")}</div><div className="mt-1 font-bold" dir="ltr">{order.order_number}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("طريقة الدفع", "Payment")}</div><div className="mt-1 font-bold">{orderPaymentBrand(order) === "card" ? t("بطاقة بنكية", "Bank card") : orderPaymentBrand(order) === "knet" ? "KNET" : t("نقدًا عند الاستلام", "Cash on delivery")}</div><div className="mt-1 text-xs text-muted-foreground">{order.payment_status === "paid" ? t("تم الدفع", "Paid") : order.payment_status === "failed" ? t("فشل الدفع", "Payment failed") : orderPaymentBrand(order) !== "cod" ? t("قيد المراجعة", "Under review") : t("بانتظار الدفع", "Payment pending")}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("الإجمالي", "Total")}</div><div className="mt-1 font-bold text-gold">{formatKWD(order.total_fils, lang)}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("التاريخ", "Date")}</div><div className="mt-1 font-bold">{new Date(order.created_at).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW")}</div></div>
        </div>

        {awaitingVerification && (
          <p className="mt-4 rounded-xl border border-gold/30 bg-gold/10 p-4 text-center text-sm text-muted-foreground">
            {t("تم استلام بياناتك وطلبك بانتظار التحقق. لم يتم خصم أي مبلغ؛ ستراجعه الإدارة وتؤكده يدويًا.", "Your details have been received and your order is awaiting verification. Nothing has been charged; the admin will review and confirm it manually.")}
          </p>
        )}
        {awaitingVerification && (user || guestOrder?.guest_token) && (
          <p role="status" className="mt-3 text-center text-xs text-muted-foreground">
            {statusError
              ? t("تعذر تحديث الحالة الآن؛ أعد تحميل الصفحة للمحاولة مجددًا.", "Status could not be refreshed; reload to try again.")
              : t("اترك هذه الصفحة مفتوحة؛ إذا وجّهتك الإدارة إلى صفحة من المتجر، ستنتقل إليها تلقائيًا.", "Keep this page open; you will automatically move to the store page selected by the admin.")}
          </p>
        )}

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h2 className="flex items-center gap-2 text-base"><Package className="h-4 w-4 text-gold" /> {t("المنتجات", "Items")}</h2>
            <div className="mt-3 space-y-2 text-sm">
              {order.items.map((item) => (
                <div key={item.id} className="flex justify-between gap-3 border-b border-border/40 pb-2">
                  <span className="text-muted-foreground">{lang === "ar" ? item.name_ar : item.name_en} × {item.quantity}</span>
                  <span className="whitespace-nowrap">{formatKWD(item.unit_price_fils * item.quantity, lang)}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="flex items-center gap-2 text-base"><MapPin className="h-4 w-4 text-gold" /> {t("عنوان التوصيل", "Delivery address")}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{order.customer_name}<br />{order.area}، {t("قطعة", "Block")} {order.block}، {order.street}، {t("منزل", "House")} {order.house}<br /><span dir="ltr">{order.phone}</span>{customerNotes && <><br />{customerNotes}</>}</p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/products" className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-sm font-semibold text-gold-foreground">{t("متابعة التسوق", "Continue shopping")} <ArrowLeft className={"h-4 w-4 " + (lang === "en" ? "rotate-180" : "")} /></Link>
          <Link to="/orders" className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-6 py-2.5 text-sm text-gold hover:bg-gold/10">{t("كل طلباتي", "All my orders")}</Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-2.5 text-sm hover:bg-card">{t("الرئيسية", "Home")}</Link>
        </div>
      </div>
    </section>
  );
}
