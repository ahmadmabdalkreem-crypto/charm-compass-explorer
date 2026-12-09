import { createFileRoute, Link } from "@tanstack/react-router";
import { PaymentDemo } from "@/components/PaymentDemo";
import { DEFAULT_PAYMENT_BRAND, parsePaymentBrandSearch, paymentBrandImage, paymentBrandLabel, paymentBrands } from "@/lib/payment-brand";
import { useLang } from "@/lib/i18n";

const title = "تجربة الدفع الآمنة — الروضتين";
const description = "عرض تجريبي ببيانات وهمية ثابتة فقط، دون إدخال بيانات بطاقات أو إرسالها ودون دفع فعلي.";

export const Route = createFileRoute("/card")({
  validateSearch: parsePaymentBrandSearch,
  head: () => ({ meta: [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: CardPage,
});

function CardPage() {
  const { t, lang } = useLang();
  const navigate = Route.useNavigate();
  const { method } = Route.useSearch();
  const brand = method ?? DEFAULT_PAYMENT_BRAND;

  return <section className="payment-reference payment-demo-surface px-4 py-8 sm:py-12">
    <div className="mx-auto max-w-md">
      <Link to="/checkout" className="mb-4 inline-flex min-h-11 items-center text-sm text-gold">{t("العودة لإتمام الطلب", "Back to checkout")}</Link>
      <div className="mb-5 rounded-2xl border border-border bg-card p-4">
        <label htmlFor="payment-brand" className="mb-2 block text-sm font-semibold">{t("طريقة الدفع", "Payment method")}</label>
        <select id="payment-brand" value={brand} className="min-h-12 w-full rounded-xl border border-input bg-background px-3" onChange={(event) => {
          const selected = paymentBrands.find((item) => item.id === event.target.value);
          if (selected) void navigate({ to: "/card", search: { method: selected.id } });
        }}>
          {paymentBrands.map((item) => <option key={item.id} value={item.id}>{paymentBrandLabel(item.id, lang)}</option>)}
        </select>
      </div>
      <PaymentDemo key={brand} brandLabel={paymentBrandLabel(brand, lang)} logoUrl={paymentBrandImage(brand).url} />
      <Link to="/cart" className="mt-5 flex min-h-12 items-center justify-center rounded-xl border border-border bg-card text-sm">{t("العودة إلى عربة التسوق", "Back to shopping cart")}</Link>
    </div>
  </section>;
}
