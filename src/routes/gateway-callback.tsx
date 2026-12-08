// MyFatoorah sends the shopper back here after the payment attempt. This page
// settles the result with the gateway, updates the order, then moves the
// shopper to the waiting page (or back to payment when it failed).
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { loadGuestOrder } from "@/lib/guest-order";
import { settleGatewayPayment, settleGuestGatewayPayment } from "@/lib/gateway.functions";
import { useLang } from "@/lib/i18n";

export const Route = createFileRoute("/gateway-callback")({
  validateSearch: z.object({
    id: z.string().uuid().optional(),
    paymentId: z.string().optional(),
    error: z.string().optional(),
  }),
  head: () => ({ meta: [{ name: "robots", content: "noindex" }] }),
  component: GatewayCallbackPage,
});

function GatewayCallbackPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const settle = useServerFn(settleGatewayPayment);
  const settleGuest = useServerFn(settleGuestGatewayPayment);
  const { id, paymentId, error } = Route.useSearch();
  const [done, setDone] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!id) {
      void navigate({ to: "/", replace: true });
      return;
    }
    const guestOrder = loadGuestOrder(id);
    const token = guestOrder?.guest_token;
    const run = async () => {
      try {
        const result = token ? await settleGuest({ data: { id, token, paymentId } }) : await settle({ data: { id, paymentId } });
        if (result.status === "paid") {
          toast.success(t("تم تأكيد الدفع", "Payment confirmed"));
          void navigate({ to: "/waiting", search: { id } });
        } else {
          void navigate({ to: "/payment" });
        }
      } catch (e: unknown) {
        const message = e instanceof Error && e.message ? e.message : null;
        toast.error(message ?? t("تعذر التحقق من الدفع. ستحتاج إلى تكرار المحاولة.", "Could not verify the payment. You will need to try again."));
        void navigate({ to: "/payment" });
      } finally {
        setDone(true);
      }
    };
    void run();
  }, [id, paymentId, error, navigate, settle, settleGuest, t]);

  return (
    <div className="container-page py-24 text-center">
      <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
        {done ? t("اكتمل التحقق", "Verification finished") : t("جارٍ التحقق من الدفع…", "Verifying your payment…")}
      </p>
    </div>
  );
}
