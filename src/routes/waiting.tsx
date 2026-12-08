// The waiting page: shown straight after payment so the shopper can see that
// their order is being checked. Nothing is charged here; the admin confirms
// payment by hand, and may send the shopper to a store page while they wait.
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Clock3, XCircle, ArrowLeft, ReceiptText } from "lucide-react";
import { z } from "zod";
import { useOrderWatch } from "@/lib/use-order-watch";
import { orderPaymentBrand, splitOrderNotes, verificationStage } from "@/lib/order-payment";
import { useLang, formatKWD } from "@/lib/i18n";

export const Route = createFileRoute("/waiting")({
  validateSearch: z.object({ id: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "WAITING — بانتظار التحقق — الروضتين" },
      { name: "description", content: "طلبك لدى الروضتين بانتظار التحقق من الدفع. لم يتم خصم أي مبلغ." },
      { property: "og:title", content: "WAITING — بانتظار التحقق — الروضتين" },
      { property: "og:description", content: "حالة طلبك لدى متجر الروضتين أثناء التحقق من الدفع." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WaitingPage,
});

function WaitingPage() {
  const { id } = Route.useSearch();
  const { lang, t } = useLang();
  const { order, user, hydrated, authLoading, isLoading, statusError } = useOrderWatch(id ?? "");

  if (!hydrated || authLoading || (user && isLoading)) {
    return <div className="container-page py-24 text-center text-muted-foreground">{t("جارٍ تحميل حالة طلبك…", "Loading your order status…")}</div>;
  }

  if (!order) {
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

  const stage = verificationStage(order);
  const { customerNotes } = splitOrderNotes(order.notes);
  const brand = orderPaymentBrand(order);

  const heading =
    stage === "awaiting"
      ? "WAITING"
      : stage === "verified"
        ? t("تم التحقق من الدفع", "Payment verified")
        : stage === "failed"
          ? t("لم يتم التحقق من الدفع", "Payment could not be verified")
          : t("الدفع عند الاستلام", "Cash on delivery");

  const message =
    stage === "awaiting"
      ? t("تم استلام بياناتك وطلبك بانتظار التحقق. لم يتم خصم أي مبلغ؛ ستراجعه الإدارة وتؤكده يدويًا.", "Your details have been received and your order is awaiting verification. Nothing has been charged; the admin will review and confirm it manually.")
      : stage === "verified"
        ? t("أكدت الإدارة الدفع. طلبك جاهز للتجهيز والتوصيل.", "The admin confirmed the payment. Your order is ready to be prepared and delivered.")
        : stage === "failed"
          ? t("تعذر تأكيد الدفع. تواصل معنا لإعادة المحاولة أو اختر طريقة دفع أخرى.", "The payment could not be confirmed. Contact us to try again or choose another payment method.")
          : t("طلبك مسجّل للدفع نقدًا عند الاستلام.", "Your order is set for cash on delivery.");

  return (
    <section className="container-page py-12 md:py-20">
      <div className="mx-auto max-w-2xl rounded-3xl border border-border/60 bg-card/40 p-6 md:p-10">
        <div className="text-center">
          <div className={`mx-auto grid h-20 w-20 place-items-center rounded-full ${stage === "failed" ? "bg-destructive/10 text-destructive" : "bg-gold/15 text-gold"}`}>
            {stage === "awaiting" ? <Clock3 className="h-10 w-10" /> : stage === "verified" ? <CheckCircle2 className="h-10 w-10" /> : stage === "failed" ? <XCircle className="h-10 w-10" /> : <ReceiptText className="h-10 w-10" />}
          </div>
          <h1 className="mt-6 font-display text-3xl tracking-[0.18em] text-gold">{heading}</h1>
          {stage === "awaiting" && (
            <p className="mt-2 font-display text-lg text-gold/90">{t("بانتظار التحقق", "Awaiting verification")}</p>
          )}
          <p className="mx-auto mt-3 max-w-lg text-sm text-muted-foreground">{message}</p>
          {stage === "awaiting" && <p className="mt-2 text-xs text-muted-foreground">{t("قد يستغرق التحقق دقائق قليلة.", "Verification usually takes a few minutes.")}</p>}
        </div>

        <div className="mt-8 grid gap-3 rounded-2xl bg-background/45 p-5 text-sm sm:grid-cols-2">
          <div><div className="text-xs text-muted-foreground">{t("رقم الطلب", "Order number")}</div><div className="mt-1 font-bold" dir="ltr">{order.order_number}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("طريقة الدفع", "Payment")}</div><div className="mt-1 font-bold">{brand === "card" ? t("بطاقة بنكية", "Bank card") : brand === "knet" ? "KNET" : t("نقدًا عند الاستلام", "Cash on delivery")}</div><div className="mt-1 text-xs text-muted-foreground">{order.payment_status === "paid" ? t("تم الدفع", "Paid") : order.payment_status === "failed" ? t("فشل الدفع", "Payment failed") : brand !== "cod" ? t("قيد المراجعة", "Under review") : t("بانتظار الدفع", "Payment pending")}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("الإجمالي", "Total")}</div><div className="mt-1 font-bold text-gold">{formatKWD(order.total_fils, lang)}</div></div>
          <div><div className="text-xs text-muted-foreground">{t("التاريخ", "Date")}</div><div className="mt-1 font-bold">{new Date(order.created_at).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW")}</div></div>
        </div>

        {customerNotes && <p className="mt-4 rounded-xl border border-border/60 p-4 text-sm text-muted-foreground">{customerNotes}</p>}

        {stage === "awaiting" && (user || order.guest_token) && (
          <p role="status" className="mt-4 text-center text-xs text-muted-foreground">
            {statusError
              ? t("تعذر تحديث الحالة الآن؛ أعد تحميل الصفحة للمحاولة مجددًا.", "Status could not be refreshed; reload to try again.")
              : t("اترك هذه الصفحة مفتوحة؛ إذا وجّهتك الإدارة إلى صفحة من المتجر، ستنتقل إليها تلقائيًا.", "Keep this page open; you will automatically move to the store page selected by the admin.")}
          </p>
        )}

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {stage === "verified" && <Link to="/order-confirmation" search={{ id: order.id }} className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-sm font-semibold text-gold-foreground">{t("تفاصيل الطلب", "Order details")} <ArrowLeft className={"h-4 w-4 " + (lang === "en" ? "rotate-180" : "")} /></Link>}
          {stage === "failed" && <Link to="/payment" search={{ method: "knet" }} className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-sm font-semibold text-gold-foreground">{t("إعادة الدفع", "Pay again")} <ArrowLeft className={"h-4 w-4 " + (lang === "en" ? "rotate-180" : "")} /></Link>}
          <Link to="/products" className={`inline-flex items-center gap-2 rounded-full border border-gold/40 px-6 py-2.5 text-sm text-gold hover:bg-gold/10 ${stage === "awaiting" ? "bg-gold text-gold-foreground" : ""}`}>{t("متابعة التسوق", "Continue shopping")}</Link>
          {user && <Link to="/orders" className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-2.5 text-sm hover:bg-card">{t("كل طلباتي", "All my orders")}</Link>}
          <Link to="/" className="inline-flex items-center gap-2 rounded-full border border-border px-6 py-2.5 text-sm hover:bg-card">{t("الرئيسية", "Home")}</Link>
        </div>
      </div>
    </section>
  );
}
