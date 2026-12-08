import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, ChevronRight, Clock3, CreditCard, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { useCart } from "@/hooks/use-cart";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { hasDeliveryDetails } from "@/lib/checkout-validation";
import {
  digitsOnly,
  formatCardNumber,
  formatExpiry,
  validateCardFields,
  type CardFieldErrors,
  type CardFieldName,
} from "@/lib/card-validation";
import { createOrder, createGuestOrder } from "@/lib/orders.functions";
import { saveGuestOrder } from "@/lib/guest-order";
import { useLang, formatKWD } from "@/lib/i18n";
import visaImage from "@/assets/payment/visa.png.asset.json";
import mastercardImage from "@/assets/payment/mastercard.png.asset.json";
import knetImage from "@/assets/payment/knet.png.asset.json";
import applePayImage from "@/assets/payment/apple-pay.png.asset.json";
import googlePayImage from "@/assets/payment/google-pay.png.asset.json";
import maestroImage from "@/assets/payment/maestro.png.asset.json";

export const Route = createFileRoute("/payment")({
  validateSearch: z.object({ method: z.enum(["knet", "card"]).optional() }),
  head: () => ({ meta: [
    { title: "بيانات الدفع — الروضتين" },
    { name: "description", content: "راجع المبلغ وأكمل بيانات طريقة الدفع لطلبك في الروضتين بدون حساب." },
    { property: "og:title", content: "بيانات الدفع — الروضتين" },
    { property: "og:description", content: "صفحة دفع المتجر ومراجعة طلبك." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: PaymentPage,
});

const CARD_FIELDS: CardFieldName[] = ["holder", "number", "expiry"];
const POINTS_TO_UNLOCK = 100;
const POINTS_VALUE_KD = 1;
const BRANDS = [
  { label: "Mastercard", image: mastercardImage },
  { label: "VISA", image: visaImage },
  { label: "Maestro", image: maestroImage },
  { label: "KNET", image: knetImage },
  { label: "Google Pay", image: googlePayImage },
  { label: "Apple Pay", image: applePayImage },
];
const BRANDS_VISIBLE = 3;

function BrandBadge({ label, image }: { label: string; image: { url: string } }) {
  return (
    <span className="payment-logo inline-flex items-center justify-center bg-card">
      <img src={image.url} alt={label} width={90} height={60} loading="lazy" className="h-full w-full object-contain" />
    </span>
  );
}

function MethodLogos({ item }: { item: "knet" | "card" }) {
  if (item === "knet") {
    return <img src={knetImage.url} alt="KNET" width={72} height={52} loading="lazy" className="h-10 w-auto object-contain" />;
  }
  return (
    <span className="flex items-center gap-2" dir="ltr">
      <img src={visaImage.url} alt="Visa" width={60} height={36} loading="lazy" className="h-8 w-auto object-contain" />
      <img src={mastercardImage.url} alt="Mastercard" width={60} height={36} loading="lazy" className="h-8 w-auto object-contain" />
    </span>
  );
}

function PaymentPage() {
  const { method = "knet" } = Route.useSearch();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { draft, setDraft } = useCheckoutDraft();
  const { lines, total, delivery, loading, isGuest } = useCart();
  const place = useServerFn(createOrder);
  const placeGuest = useServerFn(createGuestOrder);
  const [card, setCard] = useState({ holder: "", number: "", expiry: "" });
  const [errors, setErrors] = useState<CardFieldErrors>({});
  const [showAllBrands, setShowAllBrands] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  function clearError(field: CardFieldName) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !lines.length || submitting) return;
    if (!hasDeliveryDetails(draft)) {
      toast.error(t("أكمل معلومات التواصل وعنوان التوصيل أولًا.", "Complete contact and delivery details first."));
      void navigate({ to: "/checkout" });
      return;
    }
    const nextErrors = validateCardFields(card, t);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const first = CARD_FIELDS.find((field) => nextErrors[field]);
      if (first) document.getElementById(`payment-${first}`)?.focus();
      toast.error(t("أكمل الحقول المطلوبة أولًا.", "Complete the required fields first."));
      return;
    }
    setSubmitting(true);
    try {
      const summary = `${method === "card" ? "[CARD]" : "[KNET]"} • **** ${digitsOnly(card.number).slice(-4)} • ${formatExpiry(card.expiry)} • ${card.holder.trim()}`;
      const payload = { ...draft, notes: [draft.notes.trim(), summary].filter(Boolean).join("\n").slice(0, 500), payment_method: "knet" as const };
      const order = isGuest
        ? await placeGuest({ data: { ...payload, items: lines.map((line) => ({ product_id: line.product_id, quantity: line.quantity })) } })
        : await place({ data: payload });
      if (isGuest) saveGuestOrder(order);
      setDraft(null);
      setCard({ holder: "", number: "", expiry: "" });
      setErrors({});
      await qc.invalidateQueries({ queryKey: ["cart"] });
      void qc.invalidateQueries({ queryKey: ["admin-orders"] });
      void navigate({ to: "/order-confirmation", search: { id: order.id } });
    } catch {
      toast.error(t("تعذر تأكيد الطلب. تحقق من بياناتك وحاول مرة أخرى.", "Could not place your order. Check your details and try again."));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="container-page py-20 text-center">{t("جارٍ تحميل سلتك…", "Loading your cart…")}</div>;
  if (!draft || !lines.length) return <section className="container-page py-16 text-center">
    <h1 className="text-3xl font-bold">{t("أكمل بيانات الطلب أولًا", "Complete checkout details first")}</h1>
    <p className="mt-3 text-muted-foreground">{t("عُد إلى إتمام الطلب لإدخال عنوان التوصيل واختيار طريقة الدفع. لا تحتاج إلى حساب.", "Return to checkout to enter your address and choose payment. No account needed.")}</p>
    <Link to="/checkout" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3 text-gold-foreground">{t("العودة لإتمام الطلب", "Back to checkout")}</Link>
  </section>;

  const visibleBrands = showAllBrands ? BRANDS : BRANDS.slice(0, BRANDS_VISIBLE);

  return <section className="payment-reference container-page py-6 sm:py-12">
    <div className="mx-auto max-w-3xl">
      <Link to="/checkout" className="inline-flex min-h-11 items-center text-sm text-gold">{t("العودة لتعديل العنوان", "Back to edit address")}</Link>
      <h1 className="payment-title mt-3 flex items-center gap-3 text-2xl font-bold sm:text-3xl"><CreditCard className="h-6 w-6 text-gold" />{t("بيانات طريقة الدفع", "Payment details")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("راجع المبلغ وأكمل بياناتك لإرسال الطلب بانتظار التحقق.", "Review your total and complete your details to submit the order for verification.")}</p>

      <div className="payment-total mt-6 flex items-center justify-between gap-4 rounded-2xl p-5 sm:p-6"><span>{t("المبلغ الإجمالي", "Total amount")}</span><strong className="text-2xl text-gold sm:text-3xl">{formatKWD(total, lang)}</strong></div>

      <div className="payment-points mt-4 rounded-xl border border-border bg-card p-5">
        <div className="flex items-center justify-between text-sm">
          <span className="flex items-center gap-3 font-semibold"><Clock3 className="h-9 w-9 rounded-full bg-muted p-2 text-muted-foreground" />{t("نقاط الروضتين", "Al Rawdatain points")}</span>
          <span className="text-muted-foreground">{t("رصيدك", "Your balance")}: <strong className="text-gold">0</strong></span>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={POINTS_TO_UNLOCK} aria-valuenow={0}>
          <div className="h-full rounded-full bg-gold" style={{ width: "0%" }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {t(`${POINTS_TO_UNLOCK} نقطة = خصم ${POINTS_VALUE_KD} د.ك`, `${POINTS_TO_UNLOCK} points = ${POINTS_VALUE_KD} KWD off`)}
        </p>
      </div>

      <div className="payment-address mt-4 rounded-xl border border-border p-4 text-sm sm:p-5"><strong>{draft.customer_name}</strong><p className="mt-1 text-muted-foreground">{draft.area}، {draft.block}، {draft.street}، {draft.house}</p></div>

      <h2 className="payment-section-title mt-8 text-2xl font-bold">{t("اختر طريقة التوصيل", "Choose delivery method")}</h2>
      <label className="payment-delivery mt-4 flex min-h-24 items-center justify-between gap-3 rounded-2xl border-2 p-4 sm:p-6">
        <span className="flex min-w-0 items-center gap-3">
          <input type="radio" name="delivery_method" checked readOnly aria-label={t("التوصيل العادي خلال 24 إلى 72 ساعة", "Standard delivery within 24 to 72 hours")} className="h-5 w-5 shrink-0 accent-[var(--payment-radio)]" />
          <span>
            <span className="block text-lg font-bold sm:text-xl">{t("التوصيل العادي", "Standard delivery")}</span>
            <span className="block text-sm text-muted-foreground">{t("خلال 24 إلى 72 ساعة", "Within 24 to 72 hours")}</span>
          </span>
        </span>
        <span className="payment-delivery-price shrink-0 text-lg font-bold">{delivery === 0 ? t("مجاني", "Free") : formatKWD(delivery, lang)}</span>
      </label>

      <h2 className="payment-section-title mt-8 text-2xl font-bold">{t("الدفع عن طريق", "Pay via")}</h2>
      <div className="payment-brand-panel mt-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <p className="mb-4 text-sm font-medium text-muted-foreground">{t("طرق الدفع · تحقق يدوي", "Payment methods · Manual verification")}</p>
        <div className="payment-logo-grid grid grid-cols-3 items-center gap-3 sm:grid-cols-6" dir="ltr">
          {visibleBrands.map((brand) => <BrandBadge key={brand.label} label={brand.label} image={brand.image} />)}
        </div>
        {BRANDS.length > BRANDS_VISIBLE && (
          <button type="button" onClick={() => setShowAllBrands((value) => !value)} aria-expanded={showAllBrands} className="mt-3 min-h-11 text-sm text-gold underline underline-offset-4">
            {showAllBrands ? t("إظهار أقل", "Show less") : t("إظهار المزيد", "Show more")}
          </button>
        )}
      </div>

      <nav aria-label={t("اختر طريقة الدفع", "Choose payment method")} className="my-5 grid grid-cols-2 gap-3">
        {(["knet", "card"] as const).map((item) => <Link key={item} to="/payment" search={{ method: item }} aria-label={item === "knet" ? "KNET" : "Visa / Mastercard"} aria-current={method === item ? "page" : undefined} className={`payment-method relative flex min-h-20 items-center justify-center rounded-xl border-2 p-3 ${method === item ? "border-gold bg-gold/5" : "border-border bg-card"}`}>
          <span className="grid min-h-11 place-items-center rounded-lg bg-card px-3 py-1"><MethodLogos item={item} /></span>
          {method === item && <span aria-hidden="true" className="absolute end-2 top-2 grid h-5 w-5 place-items-center rounded-full bg-gold text-gold-foreground"><Check className="h-3 w-3" /></span>}
        </Link>)}
      </nav>

      <form onSubmit={submit} noValidate className="payment-form grid grid-cols-1 gap-5 sm:grid-cols-2">
        <h2 className="text-lg font-semibold sm:col-span-2">{t("بيانات البطاقة", "Card details")}</h2>
        <div className="sm:col-span-2">
          <label htmlFor="payment-holder" className="mb-2 block text-sm">{t("اسم حامل البطاقة", "Cardholder name")} <span className="text-destructive">*</span></label>
          <input id="payment-holder" required aria-required="true" aria-invalid={Boolean(errors.holder)} minLength={3} maxLength={80} autoComplete="cc-name" value={card.holder} onChange={(e) => { setCard({ ...card, holder: e.target.value }); clearError("holder"); }} className={`payment-input min-h-13 w-full rounded-xl border bg-card px-4 ${errors.holder ? "border-destructive" : "border-border"}`} />
          {errors.holder && <p className="mt-1 text-xs text-destructive">{errors.holder}</p>}
        </div>
        <div>
          <label htmlFor="payment-number" className="mb-2 block text-sm">{t("رقم البطاقة", "Card number")} <span className="text-destructive">*</span></label>
          <input id="payment-number" required aria-required="true" aria-invalid={Boolean(errors.number)} dir="ltr" inputMode="numeric" autoComplete="cc-number" maxLength={23} placeholder="0000 0000 0000 0000" value={card.number} onChange={(e) => { setCard({ ...card, number: formatCardNumber(e.target.value) }); clearError("number"); }} className={`payment-input min-h-13 w-full rounded-xl border bg-card px-4 ${errors.number ? "border-destructive" : "border-border"}`} />
          {errors.number && <p className="mt-1 text-xs text-destructive">{errors.number}</p>}
        </div>
        <div>
          <label htmlFor="payment-expiry" className="mb-2 block text-sm">{t("تاريخ الانتهاء", "Expiry date")} <span className="text-destructive">*</span></label>
          <input id="payment-expiry" required aria-required="true" aria-invalid={Boolean(errors.expiry)} dir="ltr" inputMode="numeric" autoComplete="cc-exp" maxLength={5} placeholder="MM/YY" value={card.expiry} onChange={(e) => { setCard({ ...card, expiry: formatExpiry(e.target.value) }); clearError("expiry"); }} className={`payment-input min-h-13 w-full rounded-xl border bg-card px-4 ${errors.expiry ? "border-destructive" : "border-border"}`} />
          {errors.expiry && <p className="mt-1 text-xs text-destructive">{errors.expiry}</p>}
        </div>
        <p className="text-xs leading-6 text-muted-foreground sm:col-span-2">{t("لا نطلب رمز CVV أو PIN. لا يُحفظ رقم البطاقة كاملاً — تصل الإدارة آخر 4 أرقام فقط لمراجعة الدفع.", "We never ask for CVV or PIN. The full card number is not saved; only the last 4 digits reach the admin.")}</p>
        <p className="flex gap-3 rounded-xl bg-gold/5 p-4 text-xs leading-6 sm:col-span-2"><ShieldCheck className="h-5 w-5 shrink-0 text-gold" />{t("هذه صفحة المتجر وليست صفحة البنك. لا يُخصم مبلغ الآن؛ تؤكد الإدارة الدفع يدويًا.", "This is the store page, not a bank page. Nothing is charged now; the admin verifies payment manually.")}</p>
        <div className="payment-actions flex items-center justify-between gap-3 border-t border-border pt-6 sm:col-span-2">
          <Link to="/cart" className="inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-medium sm:px-6 sm:text-sm">{t("العودة إلى عربة التسوق", "Back to shopping cart")}<ChevronLeft className="h-4 w-4" /></Link>
          <button type="submit" disabled={submitting} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-gold px-4 text-sm font-semibold text-gold-foreground disabled:opacity-60 sm:px-6">
            <ChevronRight className="h-4 w-4" />
            {submitting ? t("جارٍ تأكيد الطلب…", "Placing your order…") : t("الدفع الآن", "Pay now")}
          </button>
        </div>
      </form>
    </div>
  </section>;
}
