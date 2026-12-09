import { createFileRoute } from "@tanstack/react-router";
import { PaymentDemo } from "@/components/payment/PaymentDemo";

const title = "تجربة تصميم الدفع — الروضتين";
const description = "عرض تجريبي ببيانات وهمية ثابتة دون إدخال بيانات دفع أو حفظها أو إرسالها.";

export const Route = createFileRoute("/card")({
  head: () => ({ meta: [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: PaymentDemo,
});
