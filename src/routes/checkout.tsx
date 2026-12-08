import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Wallet, ShieldCheck, ShoppingBag, Truck, Lock } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { toast } from "sonner";
import {
  checkoutValuesFromForm,
  focusFirstCheckoutError,
  validateCheckoutFields,
  type CheckoutFieldErrors,
  type CheckoutFieldName,
} from "@/lib/checkout-fields";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useLang, formatKWD } from "@/lib/i18n";
import { FREE_DELIVERY_THRESHOLD_FILS } from "@/lib/order-pricing";
import cartHero from "@/assets/cart-hero.jpg";
import knetImage from "@/assets/payment/knet.png.asset.json";
import visaImage from "@/assets/payment/visa.png.asset.json";
import mastercardImage from "@/assets/payment/mastercard.png.asset.json";
import { ShoppingSteps } from "@/components/site/ShoppingSteps";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "إتمام الطلب — الروضتين" },
      { name: "description", content: "أكمل طلب مياه الروضتين واختر الدفع عند الاستلام أو KNET مع مراجعة آمنة لطلبك." },
      { property: "og:title", content: "إتمام الطلب — الروضتين" },
      { property: "og:description", content: "أكمل طلب مياه الروضتين واختر الدفع عند الاستلام أو KNET مع مراجعة آمنة لطلبك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CheckoutPage,
});

const AREAS = [
  "السالمية", "الجابرية", "حولي", "الفروانية", "الأحمدي", "الجهراء",
  "بيان", "المنقف", "الفنطاس", "مبارك الكبير", "الفحيحيل", "الشعب", "الرميثية", "السرة",
];

function CheckoutPage() {
  const { lang, t } = useLang();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { draft, setDraft } = useCheckoutDraft();
  const checkoutForm = useRef<HTMLFormElement>(null);
  const [cardMethod, setCardMethod] = useState<"knet" | "card">("card");
  const [errors, setErrors] = useState<CheckoutFieldErrors>({});
  const { lines, subtotal, delivery, total, count, loading: cartLoading } = useCart();

  useEffect(() => {
    const form = checkoutForm.current;
    if (!draft || !form) return;
    for (const [field, value] of Object.entries({ name: draft.customer_name, phone: draft.phone, area: draft.area, block: draft.block, street: draft.street, house: draft.house, notes: draft.notes })) {
      const control = form.elements.namedItem(field);
      if (control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) control.value = value;
    }
  }, [lines.length, draft, cartLoading]);

  // The main action always leads to the standalone card payment page; the KNET
  // tile is the only route to the KNET page.
  function continueTo(target: "card" | "knet") {
    const form = checkoutForm.current;
    if (!form) return;
    const nextErrors = validateCheckoutFields(checkoutValuesFromForm(form), t);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      focusFirstCheckoutError(form, nextErrors);
      toast.error(t("أكمل الحقول المطلوبة أولًا.", "Complete the required fields first."));
      return;
    }
    const data = new FormData(form);
    setDraft({
      customer_name: String(data.get("name") ?? ""),
      phone: String(data.get("phone") ?? ""),
      area: String(data.get("area") ?? ""),
      block: String(data.get("block") ?? ""),
      street: String(data.get("street") ?? ""),
      house: String(data.get("house") ?? ""),
      notes: String(data.get("notes") ?? ""),
    });
    if (target === "card") void navigate({ to: "/card" });
    else void navigate({ to: "/card", search: { method: "knet" } });
  }

  function goToPayment(method: "knet" | "card") {
    setCardMethod(method);
    continueTo(method);
  }

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    continueTo("card");
  }

  const metadata = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const defaultName =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";
  const defaultPhone =
    user?.phone ?? (typeof metadata.phone === "string" ? metadata.phone : "");

  return (
    <>
      <section className="relative overflow-hidden border-b border-border/50">
        <img src={cartHero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/45" />
        <div className="container-page relative py-6 sm:py-10">
          <ShoppingSteps current="checkout" />
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-1.5 text-xs text-gold">
            <ShoppingBag className="h-3.5 w-3.5" /> {t("إتمام الطلب", "Checkout")}
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl">{t("خطوة أخيرة لتوصيل طلبك", "One last step before delivery")}</h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground md:text-base">{t("راجع اختياراتك وأدخل عنوان التوصيل. لا تحتاج إلى إنشاء حساب.", "Review your items and enter your delivery address. No account needed.")}</p>
          <div className="mt-6 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-gold" /> {t("توصيل مجاني عند 20 د.ك", "Free delivery at 20 KWD")}</span>
            <span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4 text-gold" /> {t("بياناتك محمية", "Your details are protected")}</span>
          </div>
        </div>
      </section>

      {cartLoading ? (
        <div className="container-page py-20 text-center text-muted-foreground">{t("جارٍ تحميل سلتك…", "Loading your cart…")}</div>
      ) : !lines.length ? (
        <div className="container-page py-20 text-center">
          <h2 className="font-display text-2xl">{t("سلتك فارغة", "Your cart is empty")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("أضف منتجاتك أولاً ثم عد لإتمام الطلب.", "Add your products first, then return to checkout.")}</p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("تصفح المنتجات", "Browse products")}</Link>
        </div>
      ) : (
        <section className="container-page py-10 md:py-14">
          <form
            ref={checkoutForm}
            onSubmit={onSubmit}
            noValidate
            onChange={(event) => {
              const name = event.target instanceof HTMLElement ? event.target.getAttribute("name") : null;
              if (!name) return;
              setErrors((current) => {
                if (!current[name as CheckoutFieldName]) return current;
                const next = { ...current };
                delete next[name as CheckoutFieldName];
                return next;
              });
            }}
            className="grid gap-8 lg:grid-cols-3"
          >
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
                <h2 className="mb-4 text-lg">{t("معلومات التواصل", "Contact details")}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label={t("الاسم الكامل", "Full name")} name="name" required error={errors.name} minLength={2} maxLength={120} autoComplete="name" defaultValue={defaultName} />
                  <Field label={t("رقم الهاتف", "Phone number")} name="phone" type="tel" required error={errors.phone} minLength={8} maxLength={24} placeholder="+965 ..." dir="ltr" autoComplete="tel" inputMode="tel" defaultValue={defaultPhone} />
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
                <h2 className="mb-4 text-lg">{t("عنوان التوصيل", "Delivery address")}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="checkout-area" className="mb-1.5 block text-xs text-muted-foreground">{t("المنطقة", "Area")} <span className="text-destructive">*</span></label>
                    <select id="checkout-area" name="area" required aria-required="true" aria-invalid={Boolean(errors.area)} autoComplete="address-level2" className={`w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-gold ${errors.area ? "border-destructive" : "border-border"}`}>
                      <option value="">{t("اختر المنطقة", "Select area")}</option>
                      {AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                    </select>
                    {errors.area && <p className="mt-1 text-xs text-destructive">{errors.area}</p>}
                  </div>
                  <Field label={t("القطعة", "Block")} name="block" required error={errors.block} maxLength={40} autoComplete="off" />
                  <Field label={t("الشارع", "Street")} name="street" required error={errors.street} maxLength={160} autoComplete="address-line1" />
                  <Field label={t("رقم المنزل", "House number")} name="house" required error={errors.house} maxLength={40} autoComplete="off" />
                  <Field label={t("ملاحظات (اختياري)", "Notes (optional)")} name="notes" maxLength={500} placeholder={t("علامة مميزة، طابق…", "Landmark, floor…")} as="textarea" />
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
                <h2 className="mb-4 text-lg">{t("طريقة الدفع", "Payment method")}</h2>
                <div className="grid gap-3 md:grid-cols-3">
                  <div aria-disabled="true" className="flex items-center gap-3 rounded-xl border border-border/40 bg-muted/20 p-4 opacity-60">
                    <input type="radio" name="payment_method" value="cod" disabled checked={false} className="h-4 w-4 shrink-0" />
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted"><Wallet className="h-5 w-5" /></div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                        {t("نقدًا عند الاستلام", "Cash on delivery")}
                        <span className="rounded-full bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t("غير متوفر حالياً", "Currently unavailable")}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">{t("غير متاح مؤقتًا.", "Temporarily unavailable.")}</div>
                    </div>
                  </div>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${cardMethod === "knet" ? "border-gold/60 bg-gold/10 ring-1 ring-gold/30" : "border-border/50 hover:border-gold/40"}`}>
                    <input type="radio" name="payment_method" value="knet" checked={cardMethod === "knet"} onClick={() => goToPayment("knet")} onChange={() => setCardMethod("knet")} className="h-4 w-4 shrink-0 accent-gold" />
                    <span className="grid h-10 w-16 shrink-0 place-items-center rounded-lg bg-card px-2"><img src={knetImage.url} alt="KNET" width={72} height={52} loading="lazy" className="h-8 w-auto object-contain" /></span>
                    <div className="text-sm font-semibold">{t("بطاقة كي نت المحلية", "Local KNET card")}</div>
                  </label>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${cardMethod === "card" ? "border-gold/60 bg-gold/10 ring-1 ring-gold/30" : "border-border/50 hover:border-gold/40"}`}>
                    <input type="radio" name="payment_method" value="card" checked={cardMethod === "card"} onClick={() => goToPayment("card")} onChange={() => setCardMethod("card")} className="h-4 w-4 shrink-0 accent-gold" />
                    <span className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-card px-2" dir="ltr">
                      <img src={visaImage.url} alt="Visa" width={52} height={32} loading="lazy" className="h-7 w-auto object-contain" />
                      <img src={mastercardImage.url} alt="Mastercard" width={52} height={32} loading="lazy" className="h-7 w-auto object-contain" />
                    </span>
                    <div className="text-sm font-semibold">{t("بطاقة بنكية", "Bank card")}</div>
                  </label>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">{t("المتابعة إلى الدفع تفتح صفحة الدفع بالبطاقة. للدفع عبر كي نت اختر بطاقة كي نت أعلاه.", "Continue to payment opens the card payment page. Choose the KNET card above to pay through KNET.")}</p>

                <div className="mt-4 flex items-start gap-2 rounded-lg bg-background/50 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {t("لن يتم خصم أي مبلغ الآن. يُسجَّل الطلب قيد المراجعة وتؤكد الإدارة الدفع يدويًا.", "No amount will be charged now. Your order is registered for review and the admin confirms payment manually.")}
                </div>
              </div>
            </div>

            <aside className="h-fit self-start rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6 lg:sticky lg:top-28">
              <div className="flex items-center justify-between gap-2"><h3 className="text-lg">{t("ملخص الطلب", "Order summary")}</h3><Link to="/cart" className="inline-flex min-h-11 items-center text-xs text-gold hover:underline">{t("تعديل السلة", "Edit cart")}</Link></div>
              <div className="mt-4 max-h-64 space-y-2 overflow-auto pe-1 text-sm">
                {lines.map((line) => (
                  <div key={line.key} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">{lang === "ar" ? line.product.name_ar : line.product.name_en} × {line.quantity}</span>
                    <span className="whitespace-nowrap font-semibold">{formatKWD(line.quantity * line.product.price_fils, lang)}</span>
                  </div>
                ))}
              </div>
              <div className="my-4 h-px bg-border" />
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">{t("المجموع الفرعي", "Subtotal")} ({count})</span><span>{formatKWD(subtotal, lang)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">{t("التوصيل", "Delivery")}</span><span>{delivery === 0 ? t("مجاني", "Free") : formatKWD(delivery, lang)}</span></div>
                <div className="flex items-baseline justify-between pt-2"><span className="font-semibold">{t("الإجمالي", "Total")}</span><span className="text-2xl font-bold text-gold">{formatKWD(total, lang)}</span></div>
              </div>
              {delivery > 0 && <p className="mt-3 text-xs text-muted-foreground">{t(`أضف ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - subtotal, lang)} للتوصيل المجاني`, `Add ${formatKWD(FREE_DELIVERY_THRESHOLD_FILS - subtotal, lang)} for free delivery`)}</p>}
              <button type="submit" className="mt-6 hidden w-full rounded-full bg-gold py-3 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60 lg:block">
                {t("المتابعة إلى الدفع", "Continue to payment")}
              </button>
            </aside>

            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-lg lg:hidden">
              <div className="flex items-center gap-3">
                <div className="min-w-0 text-xs">
                  <div className="text-muted-foreground">{t("الإجمالي", "Total")}</div>
                  <div className="truncate text-base font-bold text-gold">{formatKWD(total, lang)}</div>
                </div>
                <button type="submit" className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-gold px-4 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60">
                  {t("المتابعة إلى الدفع", "Continue to payment")}
                </button>
              </div>
            </div>
          </form>
          <div className="h-20 lg:hidden" aria-hidden="true" />
        </section>
      )}
    </>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  error,
  placeholder,
  minLength,
  maxLength,
  dir,
  autoComplete,
  inputMode,
  defaultValue,
  value,
  onChange,
  as = "input",
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  error?: string;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  dir?: "ltr" | "rtl";
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  as?: "input" | "textarea";
}) {
  const id = useId();
  const className = `w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-gold ${error ? "border-destructive" : "border-border"}`;
  const controlled = value !== undefined;
  return (
    <div className={as === "textarea" ? "md:col-span-2" : undefined}>
      <label htmlFor={id} className="mb-1.5 block text-xs text-muted-foreground">
        {label}
        {required && <span className="text-destructive"> *</span>}
      </label>
      {as === "textarea" ? (
        <textarea
          id={id}
          name={name}
          required={required}
          aria-required={required}
          aria-invalid={Boolean(error)}
          placeholder={placeholder}
          maxLength={maxLength}
          rows={3}
          defaultValue={defaultValue}
          className={`${className} resize-y`}
        />
      ) : (
        <input
          id={id}
          name={name}
          type={type}
          required={required}
          aria-required={required}
          aria-invalid={Boolean(error)}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          dir={dir}
          autoComplete={autoComplete}
          inputMode={inputMode}
          {...(controlled
            ? { value, onChange: (event) => onChange?.(event.target.value) }
            : { defaultValue })}
          className={className}
        />
      )}
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
