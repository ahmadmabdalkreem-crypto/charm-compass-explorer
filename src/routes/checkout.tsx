import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CreditCard, Wallet, ShieldCheck, ShoppingBag, Truck, Lock } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { getCart } from "@/lib/cart.functions";
import { createOrder } from "@/lib/orders.functions";
import { useAuth } from "@/hooks/use-auth";
import { useLang, formatKWD } from "@/lib/i18n";
import { calculateDeliveryFils, FREE_DELIVERY_THRESHOLD_FILS } from "@/lib/order-pricing";
import cartHero from "@/assets/cart-hero.jpg";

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

function digitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

function formatCardNumber(value: string): string {
  return digitsOnly(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function luhnCheck(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

function formatExpiry(value: string): string {
  const digits = digitsOnly(value).slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

function expiryIsValid(value: string): boolean {
  const digits = digitsOnly(value);
  if (digits.length !== 4) return false;
  const month = Number(digits.slice(0, 2));
  const year = 2000 + Number(digits.slice(2));
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const endOfMonth = new Date(year, month, 1);
  return endOfMonth > now;
}

function CheckoutPage() {
  const { lang, t } = useLang();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const getCartFn = useServerFn(getCart);
  const createOrderFn = useServerFn(createOrder);
  const [submitting, setSubmitting] = useState(false);
  const [cardMethod, setCardMethod] = useState<"knet" | "card">("knet");
  const [card, setCard] = useState({ holder: "", number: "", expiry: "" });

  const { data: cart = [], isLoading } = useQuery({
    queryKey: ["cart", user?.id ?? "anon"],
    queryFn: () => getCartFn(),
    enabled: !!user,
  });

  const subtotal = cart.reduce((sum, line) => sum + line.product.price_fils * line.quantity, 0);
  const delivery = calculateDeliveryFils(subtotal);
  const total = subtotal + delivery;
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart.length || submitting) return;

    if (card.holder.trim().length < 3) {
      toast.error(t("أدخل اسم حامل البطاقة", "Enter the cardholder name"));
      return;
    }
    if (!luhnCheck(card.number)) {
      toast.error(t("رقم البطاقة غير صالح", "That card number is not valid"));
      return;
    }
    if (!expiryIsValid(card.expiry)) {
      toast.error(t("تاريخ انتهاء البطاقة غير صالح", "That card expiry date is not valid"));
      return;
    }

    const form = new FormData(event.currentTarget);
    const cardSummary = `${cardMethod === "card" ? "[CARD]" : "[KNET]"} • **** ${digitsOnly(card.number).slice(-4)} • ${formatExpiry(card.expiry)} • ${card.holder.trim()}`;
    const notes = [String(form.get("notes") ?? "").trim(), cardSummary].filter(Boolean).join("\n").slice(0, 500);

    setSubmitting(true);
    try {
      const order = await createOrderFn({
        data: {
          customer_name: String(form.get("name") ?? ""),
          phone: String(form.get("phone") ?? ""),
          area: String(form.get("area") ?? ""),
          block: String(form.get("block") ?? ""),
          street: String(form.get("street") ?? ""),
          house: String(form.get("house") ?? ""),
          notes,
          payment_method: "knet",
        },
      });
      await qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(
        t(
          "تم استلام طلبك وهو الآن قيد المراجعة — لم يتم خصم أي مبلغ",
          "Your order is under review — no amount has been charged",
        ),
      );
      navigate({ to: "/order-confirmation", search: { id: order.id } });
    } catch (error: unknown) {
      console.error(error);
      toast.error(
        t(
          "تعذر تأكيد الطلب. تحقق من بياناتك وحاول مرة أخرى.",
          "Could not place your order. Check your details and try again.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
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

  if (!authLoading && !user) {
    return (
      <div className="container-page py-24 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-gold" />
        <h1 className="mt-5 font-display text-3xl">{t("سلتك جاهزة للمتابعة", "Your cart is ready")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "أضف منتجاتك أولاً ثم أكمل بيانات التوصيل.",
            "Add your items first, then complete the delivery details.",
          )}
        </p>
        <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">
          {t("تصفح المنتجات", "Browse products")}
        </Link>
        <div className="mt-4">
          <Link to="/auth" search={{ redirect: "/checkout" }} className="text-xs text-muted-foreground underline hover:text-foreground">
            {t("أو سجّل الدخول لمتابعة طلباتك", "Or sign in to track your orders")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="relative overflow-hidden border-b border-border/50">
        <img src={cartHero} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/75 to-background/45" />
        <div className="container-page relative py-10 sm:py-14 md:py-20">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-1.5 text-xs text-gold">
            <ShoppingBag className="h-3.5 w-3.5" /> {t("إتمام الطلب", "Checkout")}
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl">{t("خطوة أخيرة لتوصيل طلبك", "One last step before delivery")}</h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground md:text-base">{t("راجع اختياراتك وأدخل عنوان التوصيل بكل سهولة وأمان.", "Review your items and enter your delivery address securely.")}</p>
          <div className="mt-6 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><Truck className="h-4 w-4 text-gold" /> {t("توصيل مجاني عند 20 د.ك", "Free delivery at 20 KWD")}</span>
            <span className="inline-flex items-center gap-1.5"><Lock className="h-4 w-4 text-gold" /> {t("بياناتك محمية", "Your details are protected")}</span>
          </div>
        </div>
      </section>

      {authLoading || isLoading ? (
        <div className="container-page py-20 text-center text-muted-foreground">{t("جارٍ تحميل سلتك…", "Loading your cart…")}</div>
      ) : cart.length === 0 ? (
        <div className="container-page py-20 text-center">
          <h2 className="font-display text-2xl">{t("سلتك فارغة", "Your cart is empty")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("أضف منتجاتك أولاً ثم عد لإتمام الطلب.", "Add your products first, then return to checkout.")}</p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("تصفح المنتجات", "Browse products")}</Link>
        </div>
      ) : (
        <section className="container-page py-10 md:py-14">
          <form onSubmit={onSubmit} className="grid gap-8 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
                <h2 className="mb-4 text-lg">{t("معلومات التواصل", "Contact details")}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field label={t("الاسم الكامل", "Full name")} name="name" required minLength={2} maxLength={120} autoComplete="name" defaultValue={defaultName} />
                  <Field label={t("رقم الهاتف", "Phone number")} name="phone" type="tel" required minLength={8} maxLength={24} placeholder="+965 ..." dir="ltr" autoComplete="tel" inputMode="tel" defaultValue={defaultPhone} />
                </div>
              </div>

              <div className="rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6">
                <h2 className="mb-4 text-lg">{t("عنوان التوصيل", "Delivery address")}</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label htmlFor="checkout-area" className="mb-1.5 block text-xs text-muted-foreground">{t("المنطقة", "Area")} <span className="text-destructive">*</span></label>
                    <select id="checkout-area" name="area" required autoComplete="address-level2" className="w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-gold">
                      <option value="">{t("اختر المنطقة", "Select area")}</option>
                      {AREAS.map((area) => <option key={area} value={area}>{area}</option>)}
                    </select>
                  </div>
                  <Field label={t("القطعة", "Block")} name="block" required maxLength={40} autoComplete="off" />
                  <Field label={t("الشارع", "Street")} name="street" required maxLength={160} autoComplete="address-line1" />
                  <Field label={t("رقم المنزل", "House number")} name="house" required maxLength={40} autoComplete="off" />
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
                    <input type="radio" name="payment_method" value="knet" checked={cardMethod === "knet"} onChange={() => setCardMethod("knet")} className="h-4 w-4 shrink-0 accent-gold" />
                    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${cardMethod === "knet" ? "bg-gold text-gold-foreground" : "bg-muted"}`}><CreditCard className="h-5 w-5" /></div>
                    <div><div className="text-sm font-semibold">KNET</div><div className="mt-1 text-xs text-muted-foreground">{t("بطاقة كي نت المحلية", "Local KNET card")}</div></div>
                  </label>
                  <label className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${cardMethod === "card" ? "border-gold/60 bg-gold/10 ring-1 ring-gold/30" : "border-border/50 hover:border-gold/40"}`}>
                    <input type="radio" name="payment_method" value="card" checked={cardMethod === "card"} onChange={() => setCardMethod("card")} className="h-4 w-4 shrink-0 accent-gold" />
                    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${cardMethod === "card" ? "bg-gold text-gold-foreground" : "bg-muted"}`}><CreditCard className="h-5 w-5" /></div>
                    <div><div className="text-sm font-semibold">{t("بطاقة بنكية", "Bank card")}</div><div className="mt-1 text-xs text-muted-foreground">Visa / Mastercard</div></div>
                  </label>
                </div>

                <div className="mt-4 rounded-xl border border-gold/30 bg-gold/5 p-4">
                  <h3 className="text-sm font-semibold">
                    {cardMethod === "knet" ? t("بيانات بطاقة KNET", "KNET card details") : t("بيانات البطاقة", "Card details")}
                  </h3>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <div className="md:col-span-2">
                      <Field
                        label={t("اسم حامل البطاقة", "Cardholder name")}
                        name="card_holder"
                        required
                        maxLength={80}
                        autoComplete="cc-name"
                        value={card.holder}
                        onChange={(value) => setCard((current) => ({ ...current, holder: value }))}
                      />
                    </div>
                    <Field
                      label={t("رقم البطاقة", "Card number")}
                      name="card_number"
                      required
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="0000 0000 0000 0000"
                      maxLength={23}
                      value={card.number}
                      onChange={(value) => setCard((current) => ({ ...current, number: formatCardNumber(value) }))}
                    />
                    <Field
                      label={t("تاريخ الانتهاء", "Expiry date")}
                      name="card_expiry"
                      required
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      placeholder="MM/YY"
                      maxLength={5}
                      value={card.expiry}
                      onChange={(value) => setCard((current) => ({ ...current, expiry: formatExpiry(value) }))}
                    />
                  </div>
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    {t(
                      "لا نطلب رمز CVV أو PIN. لا يُحفظ رقم البطاقة كاملاً — تصل الإدارة آخر 4 أرقام فقط لمراجعة الدفع.",
                      "We never ask for a CVV or PIN. The full card number is not saved — only the last 4 digits reach the admin for review.",
                    )}
                  </p>
                </div>

                <div className="mt-4 flex items-start gap-2 rounded-lg bg-background/50 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {t("لن يتم خصم أي مبلغ الآن. يُسجَّل الطلب قيد المراجعة وتؤكد الإدارة الدفع يدويًا.", "No amount will be charged now. Your order is registered for review and the admin confirms payment manually.")}
                </div>
              </div>
            </div>

            <aside className="h-fit self-start rounded-2xl border border-border/60 bg-card/40 p-4 sm:p-6 lg:sticky lg:top-28">
              <h3 className="text-lg">{t("ملخص الطلب", "Order summary")}</h3>
              <div className="mt-4 max-h-64 space-y-2 overflow-auto pe-1 text-sm">
                {cart.map((line) => (
                  <div key={line.id} className="flex justify-between gap-3">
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
              <button type="submit" disabled={submitting} className="mt-6 hidden w-full rounded-full bg-gold py-3 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60 lg:block">
                {submitting
                  ? t("جارٍ تأكيد الطلب…", "Placing your order…")
                  : cardMethod === "knet"
                    ? t("تأكيد الطلب — KNET", "Place order — KNET")
                    : t("تأكيد الطلب — بطاقة", "Place order — card")}
              </button>
            </aside>

            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border/70 bg-background/95 px-4 py-3 backdrop-blur-lg lg:hidden">
              <div className="flex items-center gap-3">
                <div className="min-w-0 text-xs">
                  <div className="text-muted-foreground">{t("الإجمالي", "Total")}</div>
                  <div className="truncate text-base font-bold text-gold">{formatKWD(total, lang)}</div>
                </div>
                <button type="submit" disabled={submitting} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-gold px-4 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60">
                  {submitting ? t("جارٍ تأكيد الطلب…", "Placing your order…") : t("تأكيد الطلب", "Place order")}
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
  const className = "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-gold";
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
    </div>
  );
}
