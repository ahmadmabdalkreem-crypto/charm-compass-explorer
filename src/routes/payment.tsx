import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Clock3, CreditCard, ShieldCheck } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { useLang, formatKWD } from "@/lib/i18n";
import visaImage from "@/assets/payment/visa.png.asset.json";
import mastercardImage from "@/assets/payment/mastercard.png.asset.json";
import knetImage from "@/assets/payment/knet.png.asset.json";
import applePayImage from "@/assets/payment/apple-pay.png.asset.json";
import googlePayImage from "@/assets/payment/google-pay.png.asset.json";
import maestroImage from "@/assets/payment/maestro.png.asset.json";
import {
  DEFAULT_PAYMENT_BRAND,
  paymentBrandImage,
  paymentBrandLabel,
  paymentBrands,
  type PaymentBrand,
} from "@/lib/payment-brand";

export const Route = createFileRoute("/payment")({
  head: () => ({ meta: [
    { title: "اختر طريقة الدفع — الروضتين" },
    { name: "description", content: "اختر كي نت أو بطاقة فيزا / ماستركارد لإتمام طلبك في الروضتين بدون حساب." },
    { property: "og:title", content: "اختر طريقة الدفع — الروضتين" },
    { property: "og:description", content: "صفحة اختيار طريقة الدفع في متجر الروضتين." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: PaymentPage,
});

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

function PaymentPage() {
  const { t, lang } = useLang();
  const { draft } = useCheckoutDraft();
  const { total, delivery, loading } = useCart();
  const [showAllBrands, setShowAllBrands] = useState(true);
  const [brand, setBrand] = useState<PaymentBrand>(DEFAULT_PAYMENT_BRAND);

  if (loading) return <div className="container-page py-20 text-center">{t("جارٍ تحميل سلتك…", "Loading your cart…")}</div>;
  if (!draft) return <section className="container-page py-16 text-center">
    <h1 className="text-3xl font-bold">{t("أكمل بيانات الطلب أولًا", "Complete checkout details first")}</h1>
    <p className="mt-3 text-muted-foreground">{t("عُد إلى إتمام الطلب لإدخال عنوان التوصيل واختيار طريقة الدفع. لا تحتاج إلى حساب.", "Return to checkout to enter your address and choose payment. No account needed.")}</p>
    <Link to="/checkout" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3 text-gold-foreground">{t("العودة لإتمام الطلب", "Back to checkout")}</Link>
  </section>;

  const visibleBrands = showAllBrands ? BRANDS : BRANDS.slice(0, BRANDS_VISIBLE);

  return <section className="payment-reference container-page py-6 sm:py-12">
    <div className="mx-auto max-w-3xl">
      <Link to="/checkout" className="inline-flex min-h-11 items-center text-sm text-gold">{t("العودة لتعديل العنوان", "Back to edit address")}</Link>
      <h1 className="payment-title mt-3 flex items-center gap-3 text-2xl font-bold sm:text-3xl"><CreditCard className="h-6 w-6 text-gold" />{t("اختر طريقة الدفع", "Choose payment method")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("اختر طريقتك لمعاينة تصميم تجريبي ببيانات وهمية ثابتة دون إدخال بيانات بطاقة.", "Choose a method to preview a static demo without entering card data.")}</p>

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

      <h2 className="payment-section-title mt-8 text-2xl font-bold">{t("طريقة التوصيل", "Delivery method")}</h2>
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
      <div className="mt-4 rounded-2xl border border-border bg-card p-4 sm:p-6">
        <label htmlFor="payment-brand" className="payment-section-title block text-lg font-semibold">{t("طريقة الدفع", "Payment method")}</label>
        <p className="mt-1 text-xs text-muted-foreground">{t("خيار واحد: اختر كي نت أو فيزا أو ماستركارد.", "One choice: pick KNET, Visa or Mastercard.")}</p>
        <div className="mt-3 flex items-center gap-3">
          <select
            id="payment-brand"
            value={brand}
            onChange={(event) => {
              const next = event.target.value;
              const chosen = paymentBrands.find((item) => item.id === next);
              if (chosen) setBrand(chosen.id);
            }}
            className="payment-input min-h-13 w-full flex-1 rounded-xl border border-border bg-background px-4 text-sm"
          >
            {paymentBrands.map((item) => <option key={item.id} value={item.id}>{paymentBrandLabel(item.id, lang)}</option>)}
          </select>
          <span className="grid min-h-13 w-28 shrink-0 place-items-center rounded-xl border border-border bg-card px-3" dir="ltr">
            <img src={paymentBrandImage(brand).url} alt={paymentBrandLabel(brand, "en")} width={90} height={60} loading="lazy" className="h-10 w-auto object-contain" />
          </span>
        </div>
        <Link to="/card" search={{ method: brand }} className="payment-method mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold px-6 text-sm font-semibold text-gold-foreground">
          {t("المتابعة إلى الدفع", "Continue to payment")}<ChevronRight className="h-4 w-4" />
        </Link>
      </div>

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

      <p className="mt-4 flex gap-3 rounded-xl bg-gold/5 p-4 text-xs leading-6"><ShieldCheck className="h-5 w-5 shrink-0 text-gold" />{t("الخطوة التالية عرض تجريبي فقط؛ لا يُنشأ طلب ولا تُجمع بيانات بطاقة أو يُخصم مبلغ.", "The next step is a demo only: no order is created, no card data is collected and nothing is charged.")}</p>

      <div className="payment-actions mt-6 flex items-center justify-between gap-3 border-t border-border pt-6">
        <Link to="/cart" className="inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-full border border-border bg-card px-3 text-xs font-medium sm:px-6 sm:text-sm"><ChevronLeft className="h-4 w-4" />{t("العودة إلى عربة التسوق", "Back to shopping cart")}</Link>
      </div>
    </div>
  </section>;
}
