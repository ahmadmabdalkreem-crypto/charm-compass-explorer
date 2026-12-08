import type { OrderDTO } from "@/lib/orders.functions";

// A guest order is shown on the confirmation page straight after checkout, so
// the shopper never needs an account. The order stays in this tab only.
const PREFIX = "rawdatain_guest_order_";

export function saveGuestOrder(order: OrderDTO): void {
  if (typeof window === "undefined" || typeof window.sessionStorage === "undefined") return;
  try {
    window.sessionStorage.setItem(PREFIX + order.id, JSON.stringify(order));
  } catch {
    // Nothing to do if storage is unavailable; the order itself is already saved.
  }
}

export function loadGuestOrder(id: string): OrderDTO | null {
  if (typeof window === "undefined" || typeof window.sessionStorage === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREFIX + id);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const order = parsed as Record<string, unknown>;
    return typeof order.id === "string" && typeof order.order_number === "string"
      ? (parsed as OrderDTO)
      : null;
  } catch {
    return null;
  }
}

/** The most recent guest order kept in this tab, used when the admin sends the
 * shopper to a page that has no order id in its address. */
export function readLatestGuestOrder(): OrderDTO | null {
  if (typeof window === "undefined" || typeof window.sessionStorage === "undefined") return null;
  try {
    const ids = Object.keys(window.sessionStorage)
      .filter((key) => key.startsWith(PREFIX))
      .map((key) => key.slice(PREFIX.length));
    const orders = ids
      .map((id) => loadGuestOrder(id))
      .filter((order): order is OrderDTO => Boolean(order))
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    return orders[0] ?? null;
  } catch {
    return null;
  }
}
