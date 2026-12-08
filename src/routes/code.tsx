// The verification code page. A shopper only lands here when the admin sends
// them from the waiting page: they type the code the store gave them, and it is
// stored on the order so the admin can see it. Nothing is charged here.
import { createFileRoute, Link, useHydrated, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/hooks/use-auth";
import { useLang, formatKWD } from "@/lib/i18n";
import { loadGuestOrder, readLatestGuestOrder } from "@/lib/guest-order";
import {
  listMyOrders,
  submitGuestVerificationCode,
  submitVerificationCode,
  type OrderDTO,
} from "@/lib/orders.functions";
import { formatVerificationCode, validateVerificationCode } from "@/lib/verification-code";

export const Route = createFileRoute("/code")({
  validateSearch: z.object({ id: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "رمز التحقق — الروضتين" },
      { name: "description", content: "أدخل رمز التحقق الذي أعطاك إياه فريق متجر الروضتين لتأكيد طلبك." },
      { property: "og:title", content: "رمز التحقق — الروضتين" },
      { property: "og:description", content: "صفحة إدخال رمز التحقق لطلبك لدى متجر الروضتين." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VerificationCodePage,
});

function VerificationCodePage() {
  const { id } = Route.useSearch();
  const { lang, t } = useLang();
  const { user, loading: authLoading } = useAuth();
  const hydrated = useHydrated();
  const navigate = useNavigate();
  const listFn = useServerFn(listMyOrders);
  const submitFn = useServerFn(submitVerificationCode);
  const submitGuestFn = useServerFn(submitGuestVerificationCode);

  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: myOrders, isLoading: ordersLoading } = useQuery({
    queryKey: ["my-orders", user?.id],
    queryFn: () => listFn(),
    enabled: !!user,
  });

  // A guest order lives in this tab only, so the code page finds it there.
  const guestOrder = hydrated && !user ? (id ? loadGuestOrder(id) ?? readLatestGuestOrder() : readLatestGuestOrder()) : null;
  const order: OrderDTO | null = user
    ? (myOrders?.find((item) => item.id === id) ?? myOrders?.[0] ?? null)
    : guestOrder;

  if (!hydrated || authLoading || (user && ordersLoading)) {
    return <div className="container-page py-24 text-center text-muted-foreground">{t("جارٍ التحميل…", "Loading…")}</div>;
  }

  if (!order) {
    return (
      <section className="container-page py-24 text-center">
        <h1 className="font-display text-3xl">{t("لا يوجد طلب لإدخال رمزه", "There is no order to code")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "هذه الصفحة تفتح عندما يحوّلك فريق المتجر إليها أثناء مراجعة طلبك.",
            "This page opens when the store team sends you to it while your order is being checked.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link to="/waiting" className="inline-flex min-h-11 items-center rounded-full bg-gold px-6 py-2.5 text-sm font-semibold text-gold-foreground">{t("صفحة الانتظار", "Waiting page")}</Link>
          <Link to="/checkout" className="inline-flex min-h-11 items-center rounded-full border border-border px-6 py-2.5 text-sm">{t("إتمام الطلب", "Checkout")}</Link>
        </div>
      </section>
    );
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const message = validateVerificationCode(code, t);
    setError(message);
    if (message) {
      document.getElementById("verification-code")?.focus();
      return;
    }
    if (!order) return;
    setSubmitting(true);
    try {
      if (user) {
        await submitFn({ data: { id: order.id, code } });
      } else {
        const token = order.guest_token;
        if (!token) throw new Error("missing capability");
        await submitGuestFn({ data: { id: order.id, token, code } });
      }
      toast.success(t("تم استلام الرمز.", "The code was received."));
      void navigate({ to: "/waiting", search: { id: order.id }, replace: true });
    } catch {
      toast.error(t("تعذر حفظ الرمز. حاول مرة أخرى أو تواصل مع فريق المتجر.", "Could not save the code. Try again or contact the store team."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="container-page py-10 sm:py-16">
      <div className="mx-auto max-w-lg">
        <span className="inline-flex items-center gap-2 rounded-full border border-gold/40 px-4 py-1.5 text-xs text-gold">
          <KeyRound className="h-3.5 w-3.5" /> {t("رمز التحقق", "Verification code")}
        </span>
        <h1 className="mt-4 font-display text-3xl sm:text-4xl">{t("أدخل رمز التحقق", "Enter the verification code")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          {t(
            "حوّلك فريق المتجر إلى هذه الصفحة. أدخل الرمز الذي أعطاك إياه الفريق لتأكيد طلبك.",
            "The store team sent you here. Enter the code they gave you to confirm your order.",
          )}
        </p>

        <div className="mt-6 rounded-2xl border border-border/60 bg-card/40 p-5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{t("رقم الطلب", "Order number")}</span>
            <span className="font-semibold" dir="ltr">{order.order_number}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-3 text-sm">
            <span className="text-muted-foreground">{t("المبلغ", "Amount")}</span>
            <span className="font-semibold text-gold">{formatKWD(order.total_fils, lang)}</span>
          </div>
        </div>

        <form onSubmit={submit} noValidate className="mt-6">
            <label htmlFor="verification-code" className="mb-1.5 block text-xs text-muted-foreground">
              {t("رمز التحقق", "Verification code")}
              <span className="text-destructive"> *</span>
            </label>
            <input
              id="verification-code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={6}
              value={code}
              onChange={(event) => {
                setCode(formatVerificationCode(event.target.value));
                if (error) setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-required="true"
              placeholder="000000"
              className={`w-full rounded-lg border bg-background px-3 py-3 text-center text-2xl tracking-[0.5em] outline-none focus:border-gold ${error ? "border-destructive" : "border-border"}`}
            />
            {error && <p className="mt-1 text-xs text-destructive">{error}</p>}

            <button type="submit" disabled={submitting} className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-gold px-6 text-sm font-semibold text-gold-foreground hover:opacity-90 disabled:opacity-60">
              {submitting ? t("جارٍ الحفظ…", "Saving…") : t("تأكيد الرمز", "Confirm the code")}
            </button>

            <div className="mt-4 flex items-start gap-2 rounded-lg bg-background/50 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              {t(
                "لا نرسل رسائل نصية: الرمز يمنحه لك فريق المتجر. لا تشارك أي رمز أو كلمة مرور.",
                "We do not send text messages: the store team gives you the code. Never share a code or a password.",
              )}
            </div>

            <Link to="/waiting" search={{ id: order.id }} className="mt-4 inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground">
              {t("العودة إلى صفحة الانتظار", "Back to the waiting page")}
            </Link>
          </form>
      </div>
    </section>
  );
}
