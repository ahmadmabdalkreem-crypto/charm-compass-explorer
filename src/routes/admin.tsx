import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Package, Tag, ShoppingCart, Heart, Plus, Pencil, Trash2, LogOut, ShoppingBag, Users, DollarSign, RefreshCw, Search, Bell, BellOff } from "lucide-react";
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import type { OrderDTO, OrderStatus } from "@/lib/orders.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useLang, formatKWD } from "@/lib/i18n";
import { countsTowardSales, isAwaitingVerification, orderPaymentBrand, type PaymentMethod, type PaymentStatus } from "@/lib/order-payment";
import { orderDestinations, orderDestinationSchema } from "@/lib/order-routing";
import { adminOrderDetails } from "@/lib/admin-order-details";
import { hasStoredGateway, type StoredGatewayInfo } from "@/lib/gateway";
import { collectNewOrderIds, playAlertSound, primeAlertSound, readAlertsEnabled, requestNotificationPermission, showBrowserNotification, writeAlertsEnabled } from "@/lib/admin-alerts";
import { listBrands, listProducts, type BrandDTO, type ProductDTO } from "@/lib/catalog.functions";
import {
  checkIsAdmin,
  upsertProduct,
  deleteProduct,
  upsertBrand,
  deleteBrand,
  adminStats,
  listAdminOrders,
  updateOrderStatus,
  updateOrderPaymentStatus,
  deleteOrder,
  directOrderCustomer,
} from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "لوحة الإدارة — الروضتين" },
      { name: "description", content: "إدارة الطلبات والعملاء والمنتجات والعلامات التجارية" },
      { property: "og:title", content: "لوحة الإدارة — الروضتين" },
      { property: "og:description", content: "إدارة الطلبات والعملاء والمنتجات والعلامات التجارية" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { t } = useLang();
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const checkFn = useServerFn(checkIsAdmin);

  const { data: adminCheck, isLoading: checking } = useQuery({
    queryKey: ["is-admin", user?.id],
    queryFn: () => checkFn(),
    enabled: !!user,
  });

  useEffect(() => {
    if (loading) return;
    if (!user) {
      navigate({ to: "/auth", search: { redirect: "/admin" } as never });
      return;
    }
    if (!checking && adminCheck && !adminCheck.isAdmin) {
      toast.error(t("غير مصرح لك بالدخول", "You are not authorized"));
      navigate({ to: "/" });
    }
  }, [loading, user, checking, adminCheck, navigate, t]);

  if (loading || !user || checking || !adminCheck) {
    return (
      <div className="container-page py-24 text-center text-muted-foreground">
        {t("جارٍ التحقق…", "Checking…")}
      </div>
    );
  }
  if (!adminCheck.isAdmin) return null;

  return <AdminDashboard />;
}


function AdminDashboard() {
  const { t, lang } = useLang();
  const navigate = useNavigate();
  const statsFn = useServerFn(adminStats);
  const ordersFn = useServerFn(listAdminOrders);
  const qc = useQueryClient();
  const { data: stats } = useQuery({ queryKey: ["admin-stats"], queryFn: () => statsFn() });
  const { data: orders = [], isLoading: ordersLoading, isError: ordersError, isFetching: ordersRefreshing, refetch: refreshOrders } = useQuery({
    queryKey: ["admin-orders"],
    queryFn: async () => (await ordersFn()) as OrderDTO[],
    // Realtime pushes changes instantly; this slow poll only covers a dropped socket.
    refetchInterval: 60000,
  });
  const [liveStatus, setLiveStatus] = useState<"connecting" | "live" | "offline">("connecting");

  useEffect(() => {
    let flush: number | null = null;
    let closed = false;
    const channel = supabase
      .channel("admin-orders-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => {
        // Batch bursts (status changes, seeds) into one refetch.
        if (closed || flush !== null) return;
        flush = window.setTimeout(() => {
          flush = null;
          if (closed) return;
          void qc.invalidateQueries({ queryKey: ["admin-orders"] });
          void qc.invalidateQueries({ queryKey: ["admin-stats"] });
        }, 400);
      })
      .subscribe((status) => {
        if (closed) return;
        if (status === "SUBSCRIBED") setLiveStatus("live");
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") setLiveStatus("offline");
      });
    return () => {
      closed = true;
      if (flush !== null) window.clearTimeout(flush);
      void supabase.removeChannel(channel);
    };
  }, [qc]);

  const [alerts, setAlerts] = useState(false);
  const alertsRef = useRef(false);
  const knownOrderIds = useRef<Set<string> | null>(null);

  useEffect(() => {
    const stored = readAlertsEnabled();
    setAlerts(stored);
    alertsRef.current = stored;
  }, []);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  useEffect(() => {
    if (ordersLoading) return;
    const ids = orders.map((order) => order.id);
    const known = knownOrderIds.current;
    if (known === null) {
      knownOrderIds.current = new Set(ids);
      return;
    }
    const added = collectNewOrderIds(known, orders);
    ids.forEach((id) => known.add(id));
    if (!added.length || !alertsRef.current) return;
    const first = orders.find((order) => order.id === added[0]);
    if (!first) return;
    const title = added.length > 1 ? t(`${added.length} طلبات جديدة`, `${added.length} new orders`) : t("طلب جديد", "New order");
    const body = `${first.order_number} · ${first.customer_name} · ${formatKWD(first.total_fils, lang)}`;
    playAlertSound();
    toast.success(title, { description: body });
    showBrowserNotification(title, body);
  }, [orders, ordersLoading, t, lang]);

  const orderStats = useMemo(() => {
    const confirmedSales = orders.filter(countsTowardSales);
    return {
      revenue: confirmedSales.reduce((sum, order) => sum + order.total_fils, 0),
      customers: new Set(orders.map((order) => `${order.customer_name}|${order.phone}`)).size,
      newOrders: orders.filter((order) => order.status === "new").length,
    };
  }, [orders]);

  async function toggleAlerts() {
    const next = !alerts;
    setAlerts(next);
    alertsRef.current = next;
    writeAlertsEnabled(next);
    if (!next) return;
    primeAlertSound();
    playAlertSound();
    const permission = await requestNotificationPermission();
    if (permission === "denied") {
      toast.info(t("إشعارات المتصفح ممنوعة؛ سيظل التنبيه الصوتي يعمل.", "Browser notifications are blocked; the sound still works."));
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    toast.success(t("تم تسجيل الخروج", "Signed out"));
    navigate({ to: "/" });
  }

  return (
    <div className="container-page py-8">
      <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-3xl font-bold">{t("لوحة الإدارة", "Admin Dashboard")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("إدارة الطلبات والعملاء والمنتجات والعلامات التجارية", "Manage orders, customers, products and brands")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 self-start">
          <Button variant={alerts ? "default" : "outline"} onClick={() => void toggleAlerts()} aria-pressed={alerts} className="min-h-11 gap-2">
            {alerts ? <Bell className="h-4 w-4 shrink-0" /> : <BellOff className="h-4 w-4 shrink-0" />}
            {alerts ? t("التنبيهات مفعّلة", "Alerts on") : t("تفعيل التنبيهات", "Enable alerts")}
          </Button>
          <Button variant="outline" onClick={signOut} className="min-h-11 gap-2">
            <LogOut className="h-4 w-4 shrink-0" /> {t("خروج", "Sign out")}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard icon={DollarSign} label={t("المبيعات", "Revenue")} value={formatKWD(orderStats.revenue, lang)} />
        <StatCard icon={ShoppingBag} label={t("الطلبات", "Orders")} value={orders.length} />
        <StatCard icon={Users} label={t("العملاء", "Customers")} value={orderStats.customers} />
        <StatCard icon={RefreshCw} label={t("طلبات جديدة", "New orders")} value={orderStats.newOrders} />
        <StatCard icon={Package} label={t("المنتجات", "Products")} value={stats?.products ?? 0} />
        <StatCard icon={Tag} label={t("العلامات", "Brands")} value={stats?.brands ?? 0} />
        <StatCard icon={ShoppingCart} label={t("عناصر السلة", "Cart items")} value={stats?.cartItems ?? 0} />
        <StatCard icon={Heart} label={t("المفضلة", "Wishlist")} value={stats?.wishlistItems ?? 0} />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span role="status" aria-live="polite" className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${liveStatus === "live" ? "bg-secondary text-secondary-foreground" : liveStatus === "offline" ? "bg-destructive/15 text-destructive" : "bg-muted text-muted-foreground"}`}>
            <span aria-hidden="true" className={`h-2 w-2 rounded-full ${liveStatus === "live" ? "animate-pulse bg-emerald-500" : liveStatus === "offline" ? "bg-destructive" : "bg-muted-foreground"}`} />
            {liveStatus === "live" ? t("مباشر", "Live") : liveStatus === "offline" ? t("غير متصل", "Offline") : t("جارٍ الاتصال", "Connecting")}
          </span>
          <p className="text-sm text-muted-foreground">{ordersError ? t("تعذر تحميل الطلبات. أعد المحاولة؛ هذا لا يعني عدم وجود طلبات.", "Orders could not be loaded. Try again; this does not mean there are no orders.") : liveStatus === "live" ? t("تظهر الطلبات فور وصولها دون إعادة تحميل.", "Orders appear the moment they arrive, no reload needed.") : t("يشمل طلبات الزوار؛ ويُحدَّث تلقائيًا كل دقيقة إذا تعذر الاتصال المباشر.", "Includes guest orders; falls back to a one-minute refresh if live updates drop.")}</p>
        </div>
        <Button variant="outline" disabled={ordersRefreshing} onClick={() => void refreshOrders()} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${ordersRefreshing ? "animate-spin" : ""}`} /> {t("تحديث الآن", "Refresh now")}
        </Button>
      </div>
      <Tabs defaultValue="orders" className="w-full">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="overview">{t("نظرة عامة", "Overview")}</TabsTrigger>
          <TabsTrigger value="orders">{t("الطلبات", "Orders")}</TabsTrigger>
          <TabsTrigger value="customers">{t("العملاء", "Customers")}</TabsTrigger>
          <TabsTrigger value="products">{t("المنتجات", "Products")}</TabsTrigger>
          <TabsTrigger value="brands">{t("العلامات التجارية", "Brands")}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="mt-6">
          <OverviewPanel orders={orders} loading={ordersLoading} />
        </TabsContent>
        <TabsContent value="orders" className="mt-6">
          <OrdersPanel orders={orders} loading={ordersLoading} />
        </TabsContent>
        <TabsContent value="customers" className="mt-6">
          <CustomersPanel orders={orders} loading={ordersLoading} />
        </TabsContent>
        <TabsContent value="products" className="mt-6">
          <ProductsPanel />
        </TabsContent>
        <TabsContent value="brands" className="mt-6">
          <BrandsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function StatCard({ icon: Icon, label, value }: { icon: any; label: string; value: number | string }) {
  return (
    <Card className="p-4 flex items-center gap-3">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-gold/15 text-gold">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0">
        <div className="truncate text-xl font-bold">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </Card>
  );
}

const STATUS_LABELS: Record<OrderStatus, { ar: string; en: string; className: string }> = {
  new: { ar: "جديد", en: "New", className: "bg-gold/15 text-gold" },
  processing: { ar: "قيد التجهيز", en: "Processing", className: "bg-primary/10 text-foreground" },
  delivered: { ar: "تم التوصيل", en: "Delivered", className: "bg-secondary text-secondary-foreground" },
  cancelled: { ar: "ملغى", en: "Cancelled", className: "bg-destructive/15 text-destructive" },
};

const PAYMENT_STATUS_LABELS: Record<PaymentStatus, { ar: string; en: string; className: string }> = {
  pending: { ar: "بانتظار التحقق / الدفع", en: "Awaiting verification / payment", className: "bg-gold/15 text-gold" },
  paid: { ar: "تم الدفع", en: "Paid", className: "bg-secondary text-secondary-foreground" },
  failed: { ar: "فشل الدفع", en: "Payment failed", className: "bg-destructive/15 text-destructive" },
};

function OverviewPanel({ orders, loading }: { orders: OrderDTO[]; loading: boolean }) {
  const { t, lang } = useLang();
  const salesChart = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return { date, day: date.toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW", { weekday: "short" }), total: 0 };
    });
    orders.forEach((order) => {
      if (!countsTowardSales(order)) return;
      const created = new Date(order.created_at);
      created.setHours(0, 0, 0, 0);
      const day = days.find((entry) => entry.date.getTime() === created.getTime());
      if (day) day.total += order.total_fils / 1000;
    });
    return days.map(({ day, total }) => ({ day, total: Number(total.toFixed(3)) }));
  }, [orders, lang]);

  const areaStats = useMemo(() => {
    const counts = new Map<string, number>();
    orders.forEach((order) => counts.set(order.area, (counts.get(order.area) ?? 0) + 1));
    const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const max = rows[0]?.[1] ?? 1;
    return rows.map(([name, count]) => ({ name, count, percentage: Math.round((count / max) * 100) }));
  }, [orders]);

  if (loading) return <Card className="p-10 text-center text-muted-foreground">{t("جارٍ تحميل الطلبات…", "Loading orders…")}</Card>;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base">{t("المبيعات — آخر 7 أيام", "Sales — last 7 days")}</h3>
            <Badge variant="secondary">{t("د.ك", "KWD")}</Badge>
          </div>
          <div className="h-64" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesChart} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12, border: "1px solid var(--border)", background: "var(--card)", color: "var(--foreground)" }} />
                <Line type="monotone" dataKey="total" stroke="var(--gold)" strokeWidth={3} dot={{ r: 4, fill: "var(--gold)" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 text-base">{t("أكثر المناطق طلبًا", "Top delivery areas")}</h3>
          <div className="space-y-4">
            {areaStats.map((area, index) => (
              <div key={area.name}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span className="font-semibold">#{index + 1} {area.name}</span>
                  <span className="text-muted-foreground">{area.count}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full bg-gold" style={{ width: `${area.percentage}%` }} /></div>
              </div>
            ))}
            {!areaStats.length && <p className="py-8 text-center text-sm text-muted-foreground">{t("ستظهر المناطق بعد أول طلب.", "Areas will appear after the first order.")}</p>}
          </div>
        </Card>
      </div>
      <Card className="overflow-hidden">
        <div className="border-b border-border p-5"><h3 className="text-base">{t("أحدث الطلبات", "Recent orders")}</h3></div>
        <OrdersTable orders={orders.slice(0, 6)} compact />
      </Card>
    </div>
  );
}

function OrdersPanel({ orders, loading }: { orders: OrderDTO[]; loading: boolean }) {
  const { t } = useLang();
  const [filter, setFilter] = useState<OrderStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | "all">("all");
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | "all">("all");
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("ar");
    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (paymentMethod !== "all" && order.payment_method !== paymentMethod) return false;
      if (paymentStatus !== "all" && order.payment_status !== paymentStatus) return false;
      if (!normalizedQuery) return true;
      return [order.order_number, order.customer_name, order.phone, order.area, order.block, order.street, order.house, order.notes ?? ""]
        .some((value) => value.toLocaleLowerCase("ar").includes(normalizedQuery));
    });
  }, [orders, filter, query, paymentMethod, paymentStatus]);
  const hasFilters = filter !== "all" || Boolean(query) || paymentMethod !== "all" || paymentStatus !== "all";
  const resetFilters = () => { setFilter("all"); setQuery(""); setPaymentMethod("all"); setPaymentStatus("all"); };

  return (
    <Card className="overflow-hidden">
      <div className="space-y-4 border-b border-border p-4">
        <div className="grid gap-3 lg:grid-cols-[1fr_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("رقم الطلب، العميل، الهاتف، العنوان أو الملاحظات…", "Order, customer, phone, address, or notes…")} aria-label={t("البحث في الطلبات", "Search orders")} className="ps-10" />
          </div>
          <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod | "all")} aria-label={t("تصفية حسب طريقة الدفع", "Filter by payment method")} className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-gold">
            <option value="all">{t("كل طرق الدفع", "All payment methods")}</option>
            <option value="knet">KNET</option>
            <option value="cod">{t("الدفع عند الاستلام", "Cash on delivery")}</option>
          </select>
          <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value as PaymentStatus | "all")} aria-label={t("تصفية حسب حالة الدفع", "Filter by payment status")} className="rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-gold">
            <option value="all">{t("كل حالات الدفع", "All payment statuses")}</option>
            <option value="pending">{t("بانتظار التحقق / الدفع", "Awaiting verification / payment")}</option>
            <option value="paid">{t("تم الدفع", "Paid")}</option>
            <option value="failed">{t("فشل الدفع", "Payment failed")}</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(["all", "new", "processing", "delivered", "cancelled"] as const).map((status) => (
            <Button key={status} size="sm" variant={filter === status ? "default" : "outline"} onClick={() => setFilter(status)}>
              {status === "all" ? t("كل الحالات", "All statuses") : t(STATUS_LABELS[status].ar, STATUS_LABELS[status].en)}
            </Button>
          ))}
          <span className="ms-auto text-xs text-muted-foreground">{filtered.length} {t("من", "of")} {orders.length} {t("طلب", "orders")}</span>
          {hasFilters && <Button size="sm" variant="ghost" onClick={resetFilters} className="text-gold">{t("مسح الفلاتر", "Clear filters")}</Button>}
        </div>
      </div>
      {loading ? <div className="p-10 text-center text-muted-foreground">{t("جارٍ التحميل…", "Loading…")}</div> : <OrdersTable orders={filtered} emptyMessage={orders.length ? t("لا توجد طلبات مطابقة لهذه الفلاتر", "No orders match these filters") : t("لا توجد طلبات بعد", "No orders yet")} />}
    </Card>
  );
}

function OrdersTable({ orders, compact = false, emptyMessage }: { orders: OrderDTO[]; compact?: boolean; emptyMessage?: string }) {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const updateFn = useServerFn(updateOrderStatus);
  const updatePaymentFn = useServerFn(updateOrderPaymentStatus);
  const deleteFn = useServerFn(deleteOrder);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function changeStatus(id: string, status: OrderStatus) {
    setBusyId(id);
    try {
      await updateFn({ data: { id, status } });
      await qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(t("تم تحديث حالة الطلب", "Order status updated"));
    } catch (error: any) {
      toast.error(error?.message ?? t("تعذر تحديث الطلب", "Could not update order"));
    } finally {
      setBusyId(null);
    }
  }

  async function changePaymentStatus(id: string, paymentStatus: PaymentStatus) {
    setBusyId(id);
    try {
      await updatePaymentFn({ data: { id, payment_status: paymentStatus } });
      await qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(paymentStatus === "paid" ? t("تم تأكيد الدفع", "Payment confirmed") : t("تم تحديث حالة الدفع", "Payment status updated"));
    } catch (error: any) {
      toast.error(error?.message ?? t("تعذر تحديث حالة الدفع", "Could not update payment status"));
    } finally {
      setBusyId(null);
    }
  }

  async function removeOrder(id: string) {
    if (!confirm(t("حذف هذا الطلب نهائيًا؟", "Permanently delete this order?"))) return;
    setBusyId(id);
    try {
      await deleteFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(t("تم حذف الطلب", "Order deleted"));
    } catch (error: any) {
      toast.error(error?.message ?? t("تعذر حذف الطلب", "Could not delete order"));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px] text-sm">
        <thead className="bg-card/60 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="p-3 text-start">{t("رقم الطلب", "Order")}</th>
            <th className="p-3 text-start">{t("العميل", "Customer")}</th>
            <th className="p-3 text-start">{t("المنطقة", "Area")}</th>
            <th className="p-3 text-start">{t("القطع", "Items")}</th>
            <th className="p-3 text-start">{t("الإجمالي", "Total")}</th>
            <th className="p-3 text-start">{t("الدفع", "Payment")}</th>
            <th className="p-3 text-start">{t("حالة الطلب", "Order status")}</th>
            {!compact && <th className="p-3 text-start">{t("التاريخ", "Date")}</th>}
            {!compact && <th className="p-3 text-end"></th>}
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
            const details = adminOrderDetails(order.notes);
            return (
              <tr key={order.id} className="border-t border-border/40 align-top hover:bg-card/30">
                <td className="p-3"><div className="font-semibold text-gold" dir="ltr">{order.order_number}</div><div className="mt-1 text-[10px] text-muted-foreground">{orderPaymentBrand(order) === "cod" ? t("عند الاستلام", "COD") : orderPaymentBrand(order) === "card" ? t("بطاقة", "Card") : "KNET"}</div></td>
                <td className="p-3"><div className="font-medium">{order.customer_name}</div><div className="text-xs text-muted-foreground" dir="ltr">{order.phone}</div>{!compact && <div className="mt-1 max-w-48 text-[11px] leading-5 text-muted-foreground">{order.area}، {order.block}، {order.street}، {order.house}</div>}{details.customerNotes && <div className="mt-2 max-w-56 whitespace-pre-wrap break-words rounded-md border border-gold/30 bg-gold/5 p-2 text-[11px] leading-5"><span className="font-semibold text-gold">{t("ملاحظات العميل: ", "Customer notes: ")}</span>{details.customerNotes}</div>}<AdminOrderDetails order={order} /></td>
                <td className="p-3">{order.area}</td>
                <td className="p-3">{itemCount}</td>
                <td className="p-3 font-semibold">{formatKWD(order.total_fils, lang)}</td>
                <td className="p-3">
                  {compact ? (
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs ${PAYMENT_STATUS_LABELS[order.payment_status].className}`}>{t(PAYMENT_STATUS_LABELS[order.payment_status].ar, PAYMENT_STATUS_LABELS[order.payment_status].en)}</span>
                  ) : (
                    <select aria-label={`${t("حالة الدفع", "Payment status")} ${order.order_number}`} value={order.payment_status} disabled={busyId === order.id} onChange={(event) => changePaymentStatus(order.id, event.target.value as PaymentStatus)} className={`rounded-full border-0 px-2.5 py-1 text-xs outline-none ${PAYMENT_STATUS_LABELS[order.payment_status].className}`}>
                      {(["pending", "paid", "failed"] as const).map((paymentStatus) => <option key={paymentStatus} value={paymentStatus} className="bg-background text-foreground">{t(PAYMENT_STATUS_LABELS[paymentStatus].ar, PAYMENT_STATUS_LABELS[paymentStatus].en)}</option>)}
                    </select>
                  )}
                  {(details.last4 || details.cardholder) && <div className="mt-1 max-w-44 truncate text-[10px] leading-4 text-muted-foreground" dir="ltr">{details.last4 ? `•••• ${details.last4}` : ""}{details.expiry ? ` · ${details.expiry}` : ""}{details.cardholder ? ` · ${details.cardholder}` : ""}</div>}
                  {details.verificationCode && <div className="mt-1 text-[10px] font-semibold text-gold" dir="ltr">{t("رمز التحقق: ", "Code: ")}{details.verificationCode}</div>}
                </td>
                <td className="p-3">
                  {compact ? (
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs ${STATUS_LABELS[order.status].className}`}>{t(STATUS_LABELS[order.status].ar, STATUS_LABELS[order.status].en)}</span>
                  ) : (
                    <select aria-label={`${t("حالة الطلب", "Order status")} ${order.order_number}`} value={order.status} disabled={busyId === order.id} onChange={(event) => changeStatus(order.id, event.target.value as OrderStatus)} className={`rounded-full border-0 px-2.5 py-1 text-xs outline-none ${STATUS_LABELS[order.status].className}`}>
                      {(["new", "processing", "delivered", "cancelled"] as const).map((status) => <option key={status} value={status} className="bg-background text-foreground">{t(STATUS_LABELS[status].ar, STATUS_LABELS[status].en)}</option>)}
                    </select>
                  )}
                </td>
                {!compact && <td className="p-3 text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW")}</td>}
                {!compact && <td className="p-3 text-end"><CustomerDirection order={order} /><Button size="icon" variant="ghost" disabled={busyId === order.id} onClick={() => removeOrder(order.id)} aria-label={t("حذف الطلب", "Delete order")}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>}
              </tr>
            );
          })}
          {!orders.length && <tr><td colSpan={compact ? 7 : 9} className="p-10 text-center text-muted-foreground">{emptyMessage ?? t("لا توجد طلبات بعد", "No orders yet")}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function AdminOrderDetails({ order }: { order: OrderDTO }) {
  const { t, lang } = useLang();
  const { customerNotes, cardholder, expiry, last4, verificationCode } = adminOrderDetails(order.notes);
  const fields = [
    [t("الاسم", "Name"), order.customer_name],
    [t("الهاتف", "Phone"), order.phone],
    [t("المنطقة", "Area"), order.area],
    [t("القطعة", "Block"), order.block],
    [t("الشارع", "Street"), order.street],
    [t("المنزل / المبنى", "House / building"), order.house],
  ];
  return <Dialog>
    <DialogTrigger asChild><Button variant="outline" size="sm" className="mt-3" aria-label={`${t("عرض تفاصيل الطلب", "View order details")} ${order.order_number}`}>{t("عرض التفاصيل", "View details")}</Button></DialogTrigger>
    <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{t("تفاصيل الطلب", "Order details")} <bdi>{order.order_number}</bdi></DialogTitle></DialogHeader>
      <section className="min-w-0 space-y-3">
        <h3 className="font-semibold">{t("بيانات العميل والتوصيل", "Customer and delivery")}</h3>
        <dl className="grid grid-cols-2 gap-3">
          {fields.map(([label, value]) => <div key={label} className="min-w-0 rounded-lg border border-border p-3"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words"><bdi>{value || "—"}</bdi></dd></div>)}
        </dl>
        <div><h3 className="font-semibold">{t("ملاحظات العميل", "Customer notes")}</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm">{customerNotes || t("لا توجد ملاحظات", "No notes")}</p></div>
      </section>
      <section className="min-w-0 space-y-3 border-t border-border pt-4">
        <h3 className="font-semibold">{t("محتويات الطلب", "Order items")}</h3>
        <ul className="space-y-2">{order.items.map((item) => <li key={item.id} className="min-w-0 rounded-lg bg-muted/40 p-3 text-sm"><p className="break-words">{lang === "ar" ? item.name_ar : item.name_en}</p><p className="mt-1 text-muted-foreground">{item.quantity} × {formatKWD(item.unit_price_fils, lang)} — {formatKWD(item.quantity * item.unit_price_fils, lang)}</p></li>)}</ul>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3"><dt>{t("المجموع الفرعي", "Subtotal")}</dt><dd>{formatKWD(order.subtotal_fils, lang)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("التوصيل", "Delivery")}</dt><dd>{formatKWD(order.delivery_fils, lang)}</dd></div>
          <div className="flex justify-between gap-3 font-semibold"><dt>{t("الإجمالي", "Total")}</dt><dd>{formatKWD(order.total_fils, lang)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t("طريقة الدفع", "Payment method")}</dt><dd>{orderPaymentBrand(order) === "cod" ? t("عند الاستلام", "Cash on delivery") : orderPaymentBrand(order) === "card" ? t("بطاقة", "Card") : "KNET"}</dd></div>
        </dl>
      </section>
      {(cardholder || expiry || last4 || verificationCode) && <section className="min-w-0 space-y-3 border-t border-border pt-4">
        <h3 className="font-semibold">{t("بيانات البطاقة", "Card details")}</h3>
        <dl className="space-y-2 text-sm">
          {cardholder && <div className="flex justify-between gap-3"><dt>{t("اسم حامل البطاقة", "Cardholder name")}</dt><dd className="min-w-0 break-words text-end"><bdi>{cardholder}</bdi></dd></div>}
          {expiry && <div className="flex justify-between gap-3"><dt>{t("تاريخ انتهاء البطاقة", "Card expiry")}</dt><dd dir="ltr">{expiry}</dd></div>}
          {last4 && <div className="flex justify-between gap-3"><dt>{t("آخر أربعة أرقام من البطاقة", "Last four card digits")}</dt><dd dir="ltr">•••• {last4}</dd></div>}
          {verificationCode && <div className="flex justify-between gap-3"><dt>{t("رمز التحقق الذي أدخله العميل", "Verification code entered")}</dt><dd className="font-mono tracking-[0.3em] text-gold" dir="ltr">{verificationCode}</dd></div>}
        </dl>
        <p className="text-xs text-muted-foreground">{t("رقم البطاقة الكامل ورمز الأمان CVV/PIN لا يُخزَّنان إطلاقاً، لذا لا يظهران هنا.", "The full card number and the CVV/PIN security code are never stored, so they cannot appear here.")}</p>
      </section>}
      {hasStoredGateway(order.gateway) && (() => {
        const gateway = order.gateway as StoredGatewayInfo;
        const rows: Array<[string, string]> = [];
        if (gateway.invoiceId) rows.push([t("رقم فاتورة البوابة", "Gateway invoice"), gateway.invoiceId]);
        if (gateway.transactionId) rows.push([t("رقم العملية", "Transaction"), gateway.transactionId]);
        if (gateway.paymentId) rows.push([t("معرف الدفع", "Payment id"), gateway.paymentId]);
        if (gateway.methodLabel) rows.push([t("الطريقة", "Method"), gateway.methodLabel]);
        if (gateway.statusLabel || gateway.statusLabelAr) rows.push([t("الحالة عند البوابة", "Gateway status"), gateway.statusLabelAr ?? gateway.statusLabel ?? "—"]);
        if (gateway.amountKWD != null) rows.push([t("المبلغ", "Amount"), `${gateway.amountKWD.toFixed(3)} ${gateway.currency ?? "KWD"}`]);
        const stamp = gateway.processedAt ?? gateway.updatedAt;
        if (stamp) rows.push([t("وقت العملية", "Processed at"), new Date(stamp).toLocaleString(lang === "ar" ? "ar-KW" : "en-KW")]);
        return <section className="min-w-0 space-y-3 border-t border-border pt-4">
          <h3 className="font-semibold">{t("بوابة الدفع", "Payment gateway")}</h3>
          <dl className="space-y-2 text-sm">
            {rows.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="min-w-0 break-words text-end" dir="auto"><bdi>{value}</bdi></dd></div>)}
          </dl>
        </section>;
      })()}
    </DialogContent>
  </Dialog>;
}

function CustomerDirection({ order }: { order: OrderDTO }) {
  const { t } = useLang();
  const qc = useQueryClient();
  const direct = useServerFn(directOrderCustomer);
  const [path, setPath] = useState(order.redirect_path ?? "/products");
  const mutation = useMutation({
    mutationFn: direct,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-orders"] });
      toast.success(t("تم إرسال التوجيه؛ ينتقل العميل إذا كانت صفحة الانتظار مفتوحة.", "Direction sent; the customer moves if the waiting page is open."));
    },
    onError: () => toast.error(t("تعذر إرسال التوجيه. تحقق أن الطلب ما زال بانتظار التحقق.", "Could not send direction. Check the order is still awaiting verification.")),
  });
  if (!isAwaitingVerification(order)) return null;
  return <div className="mb-2 min-w-40 space-y-2 text-start">
    <Label htmlFor={`destination-${order.id}`}>{t("توجيه العميل", "Direct customer")}</Label>
    <select id={`destination-${order.id}`} value={path} onChange={(event) => setPath(event.target.value)} className="w-full rounded-md border border-border bg-background p-2 text-xs">
      {orderDestinations.map((destination) => <option key={destination.path} value={destination.path}>{t(destination.ar, destination.en)}</option>)}
    </select>
    <Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { id: order.id, path: orderDestinationSchema.parse(path) } })}>{t("نقل العميل", "Move customer")}</Button>
    {order.redirect_path && <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { id: order.id, path: null } })}>{t("إلغاء التوجيه", "Cancel direction")}</Button>}
    <p className="max-w-48 text-[10px] text-muted-foreground">{t("يحتاج العميل إلى إبقاء صفحة الانتظار مفتوحة.", "The customer must keep the waiting page open.")}</p>
  </div>;
}

function CustomersPanel({ orders, loading }: { orders: OrderDTO[]; loading: boolean }) {
  const { t, lang } = useLang();
  const customers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; area: string; orderCount: number; spent: number; since: string }>();
    orders.forEach((order) => {
      const key = `${order.customer_name}|${order.phone}`;
      const current = map.get(key) ?? { name: order.customer_name, phone: order.phone, area: order.area, orderCount: 0, spent: 0, since: order.created_at };
      current.orderCount += 1;
      if (countsTowardSales(order)) current.spent += order.total_fils;
      if (order.created_at < current.since) current.since = order.created_at;
      current.area = order.area;
      map.set(key, current);
    });
    return [...map.values()].sort((a, b) => b.spent - a.spent);
  }, [orders]);

  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[700px] text-sm">
        <thead className="bg-card/60 text-xs uppercase text-muted-foreground"><tr><th className="p-3 text-start">{t("العميل", "Customer")}</th><th className="p-3 text-start">{t("الهاتف", "Phone")}</th><th className="p-3 text-start">{t("المنطقة", "Area")}</th><th className="p-3 text-start">{t("الطلبات", "Orders")}</th><th className="p-3 text-start">{t("الإنفاق", "Spent")}</th><th className="p-3 text-start">{t("عميل منذ", "Customer since")}</th></tr></thead>
        <tbody>
          {customers.map((customer) => (
            <tr key={`${customer.name}|${customer.phone}`} className="border-t border-border/40">
              <td className="p-3 font-medium">{customer.name}</td><td className="p-3 text-muted-foreground" dir="ltr">{customer.phone}</td><td className="p-3">{customer.area}</td><td className="p-3">{customer.orderCount}</td><td className="p-3 font-semibold text-gold">{formatKWD(customer.spent, lang)}</td><td className="p-3 text-xs text-muted-foreground">{new Date(customer.since).toLocaleDateString(lang === "ar" ? "ar-KW" : "en-KW")}</td>
            </tr>
          ))}
          {!loading && !customers.length && <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">{t("ستظهر بيانات العملاء مع الطلبات الحقيقية.", "Customer data will appear with real orders.")}</td></tr>}
          {loading && <tr><td colSpan={6} className="p-10 text-center text-muted-foreground">{t("جارٍ التحميل…", "Loading…")}</td></tr>}
        </tbody>
      </table>
    </Card>
  );
}

/* ---------- Products ---------- */

const emptyProduct: any = {
  slug: "",
  brand_id: "",
  name_ar: "",
  name_en: "",
  description_ar: "",
  description_en: "",
  size_ar: "",
  size_en: "",
  price_fils: 0,
  compare_at_fils: null,
  image_key: "",
  is_featured: false,
  is_bestseller: false,
  sort_order: 0,
};

function ProductsPanel() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const listFn = useServerFn(listProducts);
  const brandsFn = useServerFn(listBrands);
  const upsertFn = useServerFn(upsertProduct);
  const deleteFn = useServerFn(deleteProduct);

  const { data: products = [] } = useQuery({ queryKey: ["admin-products"], queryFn: () => listFn() });
  const { data: brands = [] } = useQuery({ queryKey: ["admin-brands"], queryFn: () => brandsFn() });

  const [editing, setEditing] = useState<any | null>(null);
  const [search, setSearch] = useState("");

  const filtered = products.filter((p) => {
    const q = search.toLowerCase();
    return !q || p.name_ar.toLowerCase().includes(q) || p.name_en.toLowerCase().includes(q) || p.slug.includes(q);
  });

  async function save(form: any) {
    try {
      const payload = {
        ...form,
        price_fils: Number(form.price_fils),
        compare_at_fils: form.compare_at_fils ? Number(form.compare_at_fils) : null,
        sort_order: Number(form.sort_order) || 0,
      };
      await upsertFn({ data: payload });
      toast.success(t("تم الحفظ", "Saved"));
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      // The storefront caches product, brand, cart, and wishlist data by these keys.
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["product"] });
      qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["wishlist"] });
    } catch (e: any) {
      toast.error(t("تعذر حفظ المنتج", "Could not save the product"), { description: e?.message });
    }
  }

  async function remove(id: string) {
    if (!confirm(t("حذف هذا المنتج؟", "Delete this product?"))) return;
    try {
      await deleteFn({ data: { id } });
      toast.success(t("تم الحذف", "Deleted"));
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["product"] });
      qc.invalidateQueries({ queryKey: ["cart"] });
      qc.invalidateQueries({ queryKey: ["wishlist"] });
    } catch (e: any) {
      toast.error(t("تعذر حذف المنتج", "Could not delete the product"), { description: e?.message });
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
        <Input
          placeholder={t("ابحث…", "Search…")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <Button onClick={() => setEditing({ ...emptyProduct })} className="gap-2">
          <Plus className="h-4 w-4" /> {t("إضافة منتج", "Add product")}
        </Button>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-card/60 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-3 text-start">{t("المنتج", "Product")}</th>
              <th className="p-3 text-start">{t("العلامة", "Brand")}</th>
              <th className="p-3 text-start">{t("السعر", "Price")}</th>
              <th className="p-3 text-start">{t("الحالة", "Status")}</th>
              <th className="p-3 text-end"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-t border-border/40 hover:bg-card/30">
                <td className="p-3">
                  <div className="font-medium">{lang === "ar" ? p.name_ar : p.name_en}</div>
                  <div className="text-xs text-muted-foreground">{p.slug}</div>
                </td>
                <td className="p-3">{lang === "ar" ? p.brand_name_ar : p.brand_name_en}</td>
                <td className="p-3">{formatKWD(p.price_fils, lang)}</td>
                <td className="p-3">
                  <div className="flex gap-1 flex-wrap">
                    {p.is_featured && <Badge variant="secondary">{t("مميز", "Featured")}</Badge>}
                    {p.is_bestseller && <Badge>{t("الأكثر مبيعًا", "Bestseller")}</Badge>}
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex items-center justify-end gap-1">
                    <Button size="icon" variant="ghost" onClick={() => setEditing({ ...p })}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => remove(p.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted-foreground">
                  {t("لا توجد منتجات", "No products")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <ProductDialog
        open={!!editing}
        value={editing}
        brands={brands}
        onClose={() => setEditing(null)}
        onSave={save}
      />
    </div>
  );
}

function ProductDialog({
  open,
  value,
  brands,
  onClose,
  onSave,
}: {
  open: boolean;
  value: any;
  brands: BrandDTO[];
  onClose: () => void;
  onSave: (v: any) => void;
}) {
  const { t } = useLang();
  const [form, setForm] = useState<any>(value ?? emptyProduct);
  useEffect(() => setForm(value ?? emptyProduct), [value]);
  if (!open) return null;

  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{form.id ? t("تعديل منتج", "Edit product") : t("منتج جديد", "New product")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label={t("الاسم بالعربي", "Name (AR)")}>
            <Input value={form.name_ar} onChange={(e) => set("name_ar", e.target.value)} />
          </Field>
          <Field label={t("الاسم بالإنجليزي", "Name (EN)")}>
            <Input value={form.name_en} onChange={(e) => set("name_en", e.target.value)} />
          </Field>
          <Field label={t("المعرّف (slug)", "Slug")}>
            <Input value={form.slug} onChange={(e) => set("slug", e.target.value)} />
          </Field>
          <Field label={t("العلامة التجارية", "Brand")}>
            <Select value={form.brand_id} onValueChange={(v) => set("brand_id", v)}>
              <SelectTrigger><SelectValue placeholder={t("اختر…", "Select…")} /></SelectTrigger>
              <SelectContent>
                {brands.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name_ar} · {b.name_en}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("الحجم (AR)", "Size (AR)")}>
            <Input value={form.size_ar ?? ""} onChange={(e) => set("size_ar", e.target.value)} />
          </Field>
          <Field label={t("الحجم (EN)", "Size (EN)")}>
            <Input value={form.size_en ?? ""} onChange={(e) => set("size_en", e.target.value)} />
          </Field>
          <Field label={t("السعر (فلس)", "Price (fils)")}>
            <Input type="number" min="1" step="1" required value={form.price_fils} onChange={(e) => set("price_fils", e.target.value)} />
          </Field>
          <Field label={t("السعر قبل الخصم (فلس)", "Compare-at (fils)")}>
            <Input
              type="number"
              value={form.compare_at_fils ?? ""}
              onChange={(e) => set("compare_at_fils", e.target.value || null)}
            />
          </Field>
          <Field label={t("مفتاح الصورة", "Image key")}>
            <Input value={form.image_key} onChange={(e) => set("image_key", e.target.value)} />
          </Field>
          <Field label={t("الترتيب", "Sort order")}>
            <Input type="number" value={form.sort_order ?? 0} onChange={(e) => set("sort_order", e.target.value)} />
          </Field>
          <Field label={t("الوصف (AR)", "Description (AR)")} full>
            <Textarea value={form.description_ar ?? ""} onChange={(e) => set("description_ar", e.target.value)} rows={2} />
          </Field>
          <Field label={t("الوصف (EN)", "Description (EN)")} full>
            <Textarea value={form.description_en ?? ""} onChange={(e) => set("description_en", e.target.value)} rows={2} />
          </Field>
          <div className="flex items-center gap-2">
            <Switch checked={!!form.is_featured} onCheckedChange={(v) => set("is_featured", v)} />
            <Label>{t("مميز", "Featured")}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={!!form.is_bestseller} onCheckedChange={(v) => set("is_bestseller", v)} />
            <Label>{t("الأكثر مبيعًا", "Bestseller")}</Label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("إلغاء", "Cancel")}</Button>
          <Button onClick={() => onSave(form)}>{t("حفظ", "Save")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Brands ---------- */

const emptyBrand: any = {
  slug: "", name_ar: "", name_en: "",
  tagline_ar: "", tagline_en: "",
  description_ar: "", description_en: "",
  image_key: "", sort_order: 0,
};

function BrandsPanel() {
  const { t, lang } = useLang();
  const qc = useQueryClient();
  const listFn = useServerFn(listBrands);
  const upsertFn = useServerFn(upsertBrand);
  const deleteFn = useServerFn(deleteBrand);

  const { data: brands = [] } = useQuery({ queryKey: ["admin-brands"], queryFn: () => listFn() });
  const [editing, setEditing] = useState<any | null>(null);

  async function save(form: any) {
    try {
      await upsertFn({ data: { ...form, sort_order: Number(form.sort_order) || 0 } });
      toast.success(t("تم الحفظ", "Saved"));
      setEditing(null);
      qc.invalidateQueries({ queryKey: ["admin-brands"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["brand"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (e: any) {
      toast.error(t("تعذر حفظ العلامة", "Could not save the brand"), { description: e?.message });
    }
  }
  async function remove(id: string) {
    if (!confirm(t("حذف هذه العلامة؟", "Delete this brand?"))) return;
    try {
      await deleteFn({ data: { id } });
      toast.success(t("تم الحذف", "Deleted"));
      qc.invalidateQueries({ queryKey: ["admin-brands"] });
      qc.invalidateQueries({ queryKey: ["admin-stats"] });
      qc.invalidateQueries({ queryKey: ["brands"] });
      qc.invalidateQueries({ queryKey: ["brand"] });
      qc.invalidateQueries({ queryKey: ["products"] });
    } catch (e: any) {
      toast.error(t("تعذر حذف العلامة", "Could not delete the brand"), { description: e?.message });
    }
  }

  return (
    <div>
      <div className="flex justify-end mb-4">
        <Button onClick={() => setEditing({ ...emptyBrand })} className="gap-2">
          <Plus className="h-4 w-4" /> {t("إضافة علامة", "Add brand")}
        </Button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {brands.map((b) => (
          <Card key={b.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-display text-lg font-bold">{lang === "ar" ? b.name_ar : b.name_en}</div>
                <div className="text-xs text-muted-foreground">{b.slug}</div>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => setEditing({ ...b })}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => remove(b.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
            {(b.tagline_ar || b.tagline_en) && (
              <p className="text-sm text-muted-foreground mt-2">
                {lang === "ar" ? b.tagline_ar : b.tagline_en}
              </p>
            )}
          </Card>
        ))}
      </div>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t("تعديل علامة", "Edit brand") : t("علامة جديدة", "New brand")}</DialogTitle>
          </DialogHeader>
          {editing && <BrandForm value={editing} onChange={setEditing} />}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>{t("إلغاء", "Cancel")}</Button>
            <Button onClick={() => save(editing)}>{t("حفظ", "Save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BrandForm({ value, onChange }: { value: any; onChange: (v: any) => void }) {
  const { t } = useLang();
  const set = (k: string, v: any) => onChange({ ...value, [k]: v });
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      <Field label={t("الاسم (AR)", "Name (AR)")}>
        <Input value={value.name_ar} onChange={(e) => set("name_ar", e.target.value)} />
      </Field>
      <Field label={t("الاسم (EN)", "Name (EN)")}>
        <Input value={value.name_en} onChange={(e) => set("name_en", e.target.value)} />
      </Field>
      <Field label={t("المعرّف (slug)", "Slug")}>
        <Input value={value.slug} onChange={(e) => set("slug", e.target.value)} />
      </Field>
      <Field label={t("مفتاح الصورة", "Image key")}>
        <Input value={value.image_key} onChange={(e) => set("image_key", e.target.value)} />
      </Field>
      <Field label={t("شعار قصير (AR)", "Tagline (AR)")}>
        <Input value={value.tagline_ar ?? ""} onChange={(e) => set("tagline_ar", e.target.value)} />
      </Field>
      <Field label={t("شعار قصير (EN)", "Tagline (EN)")}>
        <Input value={value.tagline_en ?? ""} onChange={(e) => set("tagline_en", e.target.value)} />
      </Field>
      <Field label={t("الوصف (AR)", "Description (AR)")} full>
        <Textarea value={value.description_ar ?? ""} onChange={(e) => set("description_ar", e.target.value)} rows={2} />
      </Field>
      <Field label={t("الوصف (EN)", "Description (EN)")} full>
        <Textarea value={value.description_en ?? ""} onChange={(e) => set("description_en", e.target.value)} rows={2} />
      </Field>
      <Field label={t("الترتيب", "Sort order")}>
        <Input type="number" value={value.sort_order ?? 0} onChange={(e) => set("sort_order", e.target.value)} />
      </Field>
    </div>
  );
}

function Field({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={full ? "md:col-span-2" : ""}>
      <Label className="text-xs text-muted-foreground mb-1 block">{label}</Label>
      {children}
    </div>
  );
}
