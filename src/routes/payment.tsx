import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { CreditCard, ShieldCheck } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { useCart } from "@/hooks/use-cart";
import { useCheckoutDraft } from "@/lib/checkout-draft";
import { hasDeliveryDetails } from "@/lib/checkout-validation";
import { createOrder, createGuestOrder } from "@/lib/orders.functions";
import { saveGuestOrder } from "@/lib/guest-order";
import { useLang, formatKWD } from "@/lib/i18n";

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


function PaymentPage() {
  const { method = "knet" } = Route.useSearch();
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { draft, setDraft } = useCheckoutDraft();
  const { lines, total, loading, isGuest } = useCart();
  const place = useServerFn(createOrder);
  const placeGuest = useServerFn(createGuestOrder);
  const [card, setCard] = useState({ holder: "", number: "", expiry: "" });
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !lines.length || submitting) return;
    if (!hasDeliveryDetails(draft)) {
      toast.error(t("أكمل معلومات التواصل وعنوان التوصيل أولًا.", "Complete contact and delivery details first."));
      void navigate({ to: "/checkout" });
      return;
    }
    if (card.holder.trim().length < 3) return void toast.error(t("أدخل اسم حامل البطاقة", "Enter the cardholder name"));
    if (!luhnCheck(card.number)) return void toast.error(t("رقم البطاقة غير صالح", "That card number is not valid"));
    if (!expiryIsValid(card.expiry)) return void toast.error(t("تاريخ انتهاء البطاقة غير صالح", "That card expiry date is not valid"));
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

  return <section className="container-page py-8 sm:py-14">
    <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card/40 p-5 sm:p-8">
      <Link to="/checkout" className="inline-flex min-h-11 items-center text-sm text-gold">{t("العودة لإتمام الطلب", "Back to checkout")}</Link>
      <h1 className="mt-3 flex items-center gap-2 text-2xl font-bold"><CreditCard className="h-6 w-6 text-gold" />{t("بيانات طريقة الدفع", "Payment details")}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{t("راجع المبلغ وأكمل بياناتك لإرسال الطلب بانتظار التحقق.", "Review your total and complete your details to submit the order for verification.")}</p>
      <div className="mt-5 flex justify-between rounded-xl bg-background p-4"><span>{t("المبلغ الإجمالي", "Total amount")}</span><strong className="text-gold">{formatKWD(total, lang)}</strong></div>
      <div className="mt-4 rounded-xl border border-border p-4 text-sm"><strong>{draft.customer_name}</strong><p className="mt-1 text-muted-foreground">{draft.area}، {draft.block}، {draft.street}، {draft.house}</p></div>
      <nav aria-label={t("اختر طريقة الدفع", "Choose payment method")} className="my-5 grid grid-cols-2 gap-3">
        {(["knet", "card"] as const).map((item) => <Link key={item} to="/payment" search={{ method: item }} aria-current={method === item ? "page" : undefined} className={`flex min-h-16 items-center justify-center rounded-xl border p-3 text-sm font-semibold ${method === item ? "border-gold bg-gold/10 text-gold" : "border-border"}`}>{item === "knet" ? "KNET" : "Visa / Mastercard"}</Link>)}
      </nav>
      <form onSubmit={submit} className="space-y-4">
        <h2 className="font-semibold">{method === "knet" ? t("بيانات بطاقة KNET", "KNET card details") : t("بيانات البطاقة", "Card details")}</h2>
        <div><label htmlFor="payment-holder" className="mb-2 block text-sm">{t("اسم حامل البطاقة", "Cardholder name")}</label><input id="payment-holder" required minLength={3} maxLength={80} autoComplete="cc-name" value={card.holder} onChange={(e) => setCard({ ...card, holder: e.target.value })} className="min-h-12 w-full rounded-lg border border-border bg-background px-3" /></div>
        <div><label htmlFor="payment-number" className="mb-2 block text-sm">{t("رقم البطاقة", "Card number")}</label><input id="payment-number" required dir="ltr" inputMode="numeric" autoComplete="cc-number" maxLength={23} placeholder="0000 0000 0000 0000" value={card.number} onChange={(e) => setCard({ ...card, number: formatCardNumber(e.target.value) })} className="min-h-12 w-full rounded-lg border border-border bg-background px-3" /></div>
        <div><label htmlFor="payment-expiry" className="mb-2 block text-sm">{t("تاريخ الانتهاء", "Expiry date")}</label><input id="payment-expiry" required dir="ltr" inputMode="numeric" autoComplete="cc-exp" maxLength={5} placeholder="MM/YY" value={card.expiry} onChange={(e) => setCard({ ...card, expiry: formatExpiry(e.target.value) })} className="min-h-12 w-full rounded-lg border border-border bg-background px-3" /></div>
        <p className="text-xs leading-6 text-muted-foreground">{t("لا نطلب رمز CVV أو PIN. لا يُحفظ رقم البطاقة كاملاً — تصل الإدارة آخر 4 أرقام فقط لمراجعة الدفع.", "We never ask for CVV or PIN. The full card number is not saved; only the last 4 digits reach the admin.")}</p>
        <p className="flex gap-2 rounded-xl bg-gold/10 p-4 text-xs leading-6"><ShieldCheck className="h-5 w-5 shrink-0 text-gold" />{t("هذه صفحة المتجر وليست صفحة البنك. لا يُخصم مبلغ الآن؛ تؤكد الإدارة الدفع يدويًا.", "This is the store page, not a bank page. Nothing is charged now; the admin verifies payment manually.")}</p>
        <button type="submit" disabled={submitting} className="min-h-12 w-full rounded-xl bg-gold px-5 text-sm font-semibold text-gold-foreground disabled:opacity-60">{submitting ? t("جارٍ تأكيد الطلب…", "Placing your order…") : t("تأكيد البيانات والمتابعة", "Confirm details and continue")}</button>
      </form>
    </div>
  </section>;
}
