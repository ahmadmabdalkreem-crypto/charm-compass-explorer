import { createFileRoute, Link } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/knet")({
  head: () => ({ meta: [
    { title: "KNET — الروضتين" },
    { name: "description", content: "حالة توفر الدفع عبر كي نت في متجر الروضتين." },
    { property: "og:title", content: "KNET — الروضتين" },
    { property: "og:description", content: "حالة توفر الدفع عبر كي نت في متجر الروضتين." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: KnetPage,
});

function KnetPage() {
  const { t } = useLang();
  return <section className="container-page py-16 text-center">
    <h1 className="text-3xl font-bold">{t("الدفع عبر كي نت غير متاح حاليًا", "KNET payment is currently unavailable")}</h1>
    <p className="mx-auto mt-3 max-w-xl text-muted-foreground">{t("يلزم ربط بوابة دفع معتمدة قبل قبول بيانات الدفع. لا تدخل رقم البطاقة أو رمز الأمان أو الرقم السري هنا.", "An approved payment provider must be connected before accepting payment details. Do not enter your card number, security code, or PIN here.")}</p>
    <Link to="/checkout" className="mt-6 inline-flex rounded-full bg-gold px-6 py-3 text-gold-foreground">{t("العودة لإتمام الطلب", "Back to checkout")}</Link>
  </section>;
}
