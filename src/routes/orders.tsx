import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, LogOut, Package, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { listMyOrders, type OrderDTO, type OrderStatus } from "@/lib/orders.functions";
import { orderPaymentBrand, type PaymentStatus } from "@/lib/order-payment";
import { useAuth } from "@/hooks/use-auth";
import { formatKWD, useLang } from "@/lib/i18n";
import { isAnonymousUser } from "@/lib/guest-session";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/orders")({
  head: () => ({
    meta: [
      { title: "طلباتي — الروضتين" },
      { name: "description", content: "تابع طلباتك من الروضتين وحالة الدفع والتوصيل في مكان واحد." },
      { property: "og:title", content: "طلباتي — الروضتين" },
      { property: "og:description", content: "تابع طلباتك من الروضتين وحالة الدفع والتوصيل في مكان واحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OrdersPage,
});

const ORDER_STATUS: Record<OrderStatus, { ar: string; en: string; className: string }> = {
  new: { ar: "طلب جديد", en: "New order", className: "bg-gold/15 text-gold" },
  processing: { ar: "قيد التجهيز", en: "Processing", className: "bg-primary/10 text-foreground" },
  delivered: { ar: "تم التوصيل", en: "Delivered", className: "bg-secondary text-secondary-foreground" },
  cancelled: { ar: "ملغى", en: "Cancelled", className: "bg-destructive/15 text-destructive" },
};

const PAYMENT_STATUS: Record<PaymentStatus, { ar: string; en: string }> = {
  pending: { ar: "بانتظار الدفع", en: "Payment pending" },
  paid: { ar: "تم الدفع", en: "Paid" },
  failed: { ar: "فشل الدفع", en: "Payment failed" },
};

function OrdersPage() {
  const { lang, t } = useLang();
  const { user, loading: authLoading } = useAuth();
  const isAnonymous = isAnonymousUser(user);
  const navigate = useNavigate();
  const listOrdersFn = useServerFn(listMyOrders);
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ["my-orders", user?.id],
    queryFn: async () => (await listOrdersFn()) as OrderDTO[],
    enabled: !!user,
  });

  async function signOut() {
    await supabase.auth.signOut();
    toast.success(t("تم تسجيل الخروج", "Signed out"));
    navigate({ to: "/" });
  }

  if (authLoading) {
    return <div className="container-page py-24 text-center text-muted-foreground">{t("جارٍ تحميل حسابك…", "Loading your account…")}</div>;
  }

  if (!user) {
    return (
      <div className="container-page py-24 text-center">
        <Package className="mx-auto h-11 w-11 text-gold" />
        <h1 className="mt-5 font-display text-3xl">{t("سجّل الدخول لعرض طلباتك", "Sign in to view your orders")}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("ستجد هنا حالة الدفع والتجهيز والتوصيل لكل طلب.", "Track payment, preparation, and delivery for every order here.")}</p>
        <Link to="/auth" search={{ redirect: "/orders" }} className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("تسجيل الدخول", "Sign in")}</Link>
      </div>
    );
  }

  return (
    <section className="container-page py-10 md:py-14">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-widest text-gold">{t("حسابي", "My account")}</div>
          <h1 className="mt-2 truncate font-display text-4xl">{t("طلباتي", "My orders")}</h1>
          <p className="mt-2 break-all text-sm text-muted-foreground">
            <span dir={user.email ? "ltr" : undefined}>
              {user.email ?? user.phone ?? t("زائر — طلبات هذا الجهاز", "Guest — orders on this device")}
            </span>
          </p>
          {isAnonymous && (
            <Link to="/auth" search={{ redirect: "/orders" }} className="mt-2 inline-block text-xs text-gold underline">
              {t("أنشئ حسابًا لحفظ طلباتك والوصول إليها من أي جهاز", "Create an account to keep your orders on any device")}
            </Link>
          )}
        </div>
        <button onClick={signOut} className="inline-flex min-h-11 shrink-0 items-center gap-2 self-start rounded-full border border-border px-4 py-2.5 text-sm hover:bg-card sm:px-5">
          <LogOut className="h-4 w-4 shrink-0" /> {t("تسجيل الخروج", "Sign out")}
        </button>
      </div>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <SummaryCard label={t("كل الطلبات", "Total orders")} value={orders.length} />
        <SummaryCard label={t("قيد التنفيذ", "In progress")} value={orders.filter((order) => order.status === "new" || order.status === "processing").length} />
        <SummaryCard label={t("تم توصيلها", "Delivered")} value={orders.filter((order) => order.status === "delivered").length} />
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-muted-foreground">{t("جارٍ تحميل طلباتك…", "Loading your orders…")}</div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-border/60 bg-card/40 px-6 py-16 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-gold" />
          <h2 className="mt-4 text-2xl">{t("لا توجد طلبات بعد", "No orders yet")}</h2>
          <p className="mt-2 text-sm text-muted-foreground">{t("ابدأ التسوق وسيظهر سجل طلباتك هنا.", "Start shopping and your order history will appear here.")}</p>
          <Link to="/products" className="mt-6 inline-block rounded-full bg-gold px-7 py-3 text-sm font-semibold text-gold-foreground">{t("تصفح المنتجات", "Browse products")}</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const brand = orderPaymentBrand(order);
            const paymentLabel = order.payment_status === "pending" && brand !== "cod"
              ? t("قيد المراجعة", "Under review")
              : brand === "cod" && order.payment_status === "pending"
                ? t("يدفع عند الاستلام", "Pay on delivery")
                : t(PAYMENT_STATUS[order.payment_status].ar, PAYMENT_STATUS[order.payment_status].en);
            return (
              <Link key={order.id} to="/order-confirmation" search={{ id: order.id }} className="group block rounded-2xl border border-border/60 bg-card/40 p-5 transition hover:border-gold/50 hover:bg-card">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold text-gold" dir="ltr">{order.order_number}</div>
                    <div className="mt-1 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW", { year: "numeric", month: "long", day: "numeric" })}</div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs ${ORDER_STATUS[order.status].className}`}>{t(ORDER_STATUS[order.status].ar, ORDER_STATUS[order.status].en)}</span>
                </div>
                <div className="mt-5 grid grid-cols-2 gap-4 border-t border-border/40 pt-4 text-sm md:grid-cols-4">
                  <div><div className="text-xs text-muted-foreground">{t("المنتجات", "Items")}</div><div className="mt-1 font-semibold">{itemCount}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t("الإجمالي", "Total")}</div><div className="mt-1 font-semibold">{formatKWD(order.total_fils, lang)}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t("طريقة الدفع", "Payment method")}</div><div className="mt-1 font-semibold">{brand === "card" ? t("بطاقة بنكية", "Bank card") : brand === "knet" ? "KNET" : t("عند الاستلام", "Cash on delivery")}</div></div>
                  <div><div className="text-xs text-muted-foreground">{t("حالة الدفع", "Payment status")}</div><div className="mt-1 font-semibold">{paymentLabel}</div></div>
                </div>
                <div className="mt-4 flex items-center justify-end gap-1 text-xs text-gold">
                  {t("عرض تفاصيل الطلب", "View order details")}
                  <ArrowLeft className={"h-3.5 w-3.5 transition group-hover:-translate-x-1 " + (lang === "en" ? "rotate-180" : "")} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return <div className="rounded-2xl border border-border/60 bg-card/40 p-5"><div className="text-2xl font-bold text-gold">{value}</div><div className="mt-1 text-xs text-muted-foreground">{label}</div></div>;
}
