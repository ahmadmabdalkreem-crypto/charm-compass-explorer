import { Link } from "@tanstack/react-router";
import { Check } from "lucide-react";
import { useLang } from "@/lib/i18n";

/** Shared orientation for shopping pages; this never gates navigation. */
export function ShoppingSteps({ current }: { current: "cart" | "checkout" }) {
  const { t } = useLang();
  return (
    <nav aria-label={t("خطوات الطلب", "Order steps")} className="mb-6">
      <ol className="flex items-center gap-2 text-xs sm:gap-4 sm:text-sm">
        <li><Link to="/products" className="inline-flex min-h-11 items-center gap-2 text-muted-foreground hover:text-gold"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-accent-foreground"><Check className="h-3.5 w-3.5" /></span>{t("التسوّق", "Shop")}</Link></li>
        <li aria-hidden="true" className="h-px min-w-3 flex-1 bg-border" />
        <li><Link to="/cart" aria-current={current === "cart" ? "step" : undefined} className={`inline-flex min-h-11 items-center gap-2 ${current === "cart" ? "font-semibold text-gold" : "text-muted-foreground hover:text-gold"}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${current === "cart" ? "bg-gold text-gold-foreground" : "bg-accent text-accent-foreground"}`}>{current === "checkout" ? <Check className="h-3.5 w-3.5" /> : "2"}</span>{t("السلة", "Cart")}</Link></li>
        <li aria-hidden="true" className="h-px min-w-3 flex-1 bg-border" />
        <li aria-current={current === "checkout" ? "step" : undefined} className={`inline-flex items-center gap-2 ${current === "checkout" ? "font-semibold text-gold" : "text-muted-foreground"}`}><span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${current === "checkout" ? "bg-gold text-gold-foreground" : "bg-muted"}`}>3</span>{t("إتمام الطلب", "Checkout")}</li>
      </ol>
    </nav>
  );
}