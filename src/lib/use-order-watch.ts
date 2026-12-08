// Shared order watcher for the pages that follow an order while it is being
// checked: it loads the order for a signed-in shopper or a guest, keeps polling
// every few seconds, and moves the customer when the admin sends a direction.
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useHydrated, useNavigate } from "@tanstack/react-router";
import { getOrder, getGuestOrderStatus, type OrderDTO } from "@/lib/orders.functions";
import { orderDestinationSchema } from "@/lib/order-routing";
import { loadGuestOrder } from "@/lib/guest-order";
import { isAwaitingVerification } from "@/lib/order-payment";
import { useAuth } from "@/hooks/use-auth";

export function useOrderWatch(id: string) {
  const { user, loading: authLoading } = useAuth();
  const getOrderFn = useServerFn(getOrder);
  const guestStatusFn = useServerFn(getGuestOrderStatus);
  const hydrated = useHydrated();
  const navigate = useNavigate();

  const { data: serverOrder, isLoading } = useQuery({
    queryKey: ["order", id, user?.id],
    queryFn: () => getOrderFn({ data: { id } }),
    enabled: !!user && !!id,
    refetchInterval: 3000,
  });

  // A guest order was placed without an account: it is kept in this tab only.
  const guestOrder = hydrated && !user && id ? loadGuestOrder(id) : null;
  const { data: guestStatus, isError: statusError } = useQuery({
    queryKey: ["guest-order-status", id],
    queryFn: () => guestStatusFn({ data: { id, token: guestOrder!.guest_token! } }),
    enabled: !!guestOrder?.guest_token && !user,
    refetchInterval: 3000,
    retry: false,
  });

  const order: OrderDTO | null = user ? (serverOrder ?? null) : guestOrder ? { ...guestOrder, ...guestStatus } : null;

  useEffect(() => {
    if (!order || !isAwaitingVerification(order)) return;
    const destination = orderDestinationSchema.safeParse(order.redirect_path);
    if (destination.success) void navigate({ to: destination.data, search: {}, replace: true });
  }, [order?.redirect_path, order?.payment_status, navigate]);

  return { order, user, hydrated, authLoading, isLoading, statusError, guestOrder };
}
