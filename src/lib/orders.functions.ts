import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { paymentStatusSchema, type PaymentMethod, type PaymentStatus } from "@/lib/order-payment";
import { calculateDeliveryFils } from "@/lib/order-pricing";
import { safeActionError } from "@/lib/safe-error";
import { hashGuestToken } from "@/lib/order-routing";
import type { StoredGatewayInfo } from "@/lib/gateway";
import { appendVerificationCode } from "@/lib/verification-code";
import { checkoutSchema } from "@/lib/checkout-schema";

export type OrderStatus = "new" | "processing" | "delivered" | "cancelled";

export type OrderItemDTO = {
  id: string;
  product_id: string | null;
  name_ar: string;
  name_en: string;
  unit_price_fils: number;
  quantity: number;
};

export type OrderDTO = {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  phone: string;
  area: string;
  block: string;
  street: string;
  house: string;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: OrderStatus;
  subtotal_fils: number;
  delivery_fils: number;
  total_fils: number;
  created_at: string;
  items: OrderItemDTO[];
  redirect_path?: string | null;
  gateway?: StoredGatewayInfo | null;
  guest_token?: string;
};

const ORDER_SELECT =
  "id, order_number, user_id, customer_name, phone, area, block, street, house, notes, payment_method, payment_status, status, subtotal_fils, delivery_fils, total_fils, created_at, redirect_path, gateway, order_items(id, product_id, name_ar, name_en, unit_price_fils, quantity)";

export function mapOrder(row: any): OrderDTO {
  return { ...row, items: row.order_items ?? [] } as OrderDTO;
}

export const createOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => checkoutSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: orderId, error } = await (context.supabase as any).rpc("create_order_from_cart", {
      p_customer_name: data.customer_name,
      p_phone: data.phone,
      p_area: data.area,
      p_block: data.block,
      p_street: data.street,
      p_house: data.house,
      p_notes: data.notes ?? null,
      p_payment_method: data.payment_method,
    });
    if (error) throw safeActionError(error, "Could not place your order. Check your details and try again.");

    const { data: row, error: readError } = await (context.supabase as any)
      .from("orders")
      .select(ORDER_SELECT)
      .eq("id", orderId)
      .eq("user_id", context.userId)
      .single();
    if (readError) throw safeActionError(readError, "Your order was received but could not be loaded. Please open your orders.");
    return mapOrder(row);
  });

export const listMyOrders = createServerFn({ method: "GET" })  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await (context.supabase as any)
      .from("orders")
      .select(ORDER_SELECT)
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw safeActionError(error, "Unable to load your orders. Please try again.");
    return ((data ?? []) as any[]).map(mapOrder);
  });

export const getOrder = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await (context.supabase as any)
      .from("orders")
      .select(ORDER_SELECT)
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw safeActionError(error, "Unable to load this order. Please try again.");
    return row ? mapOrder(row) : null;
  });

const guestOrderSchema = checkoutSchema.extend({
  items: z
    .array(z.object({ product_id: z.string().uuid(), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(30),
});

/**
 * Guest checkout: places an order without an account. Prices are read from the
 * database here, never from the browser, so a guest cannot change what they pay.
 */
export const createGuestOrder = createServerFn({ method: "POST" })
  .inputValidator((input) => guestOrderSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const ids = Array.from(new Set(data.items.map((item) => item.product_id)));
    const { data: products, error: productError } = await supabaseAdmin
      .from("products")
      .select("id, name_ar, name_en, price_fils")
      .in("id", ids);
    if (productError) throw safeActionError(productError, "Could not place your order. Please try again.");

    const byId = new Map((products ?? []).map((product) => [product.id, product]));
    const items = data.items.map((item) => {
      const product = byId.get(item.product_id);
      if (!product) {
        throw new Error("Some products are no longer available. Please refresh the page and try again.");
      }
      return {
        product_id: product.id,
        name_ar: product.name_ar,
        name_en: product.name_en,
        unit_price_fils: product.price_fils,
        quantity: item.quantity,
      };
    });

    const subtotal = items.reduce((sum, item) => sum + item.unit_price_fils * item.quantity, 0);
    const delivery = calculateDeliveryFils(subtotal);
    const guestToken = crypto.randomUUID() + crypto.randomUUID();
    const guestTokenHash = await hashGuestToken(guestToken);

    const { data: created, error: orderError } = await supabaseAdmin
      .from("orders")
      .insert({
        user_id: crypto.randomUUID(),
        guest_token_hash: guestTokenHash,
        customer_name: data.customer_name,
        phone: data.phone,
        area: data.area,
        block: data.block,
        street: data.street,
        house: data.house,
        notes: data.notes ?? null,
        payment_method: data.payment_method,
        payment_status: "pending",
        status: "new",
        subtotal_fils: subtotal,
        delivery_fils: delivery,
        total_fils: subtotal + delivery,
      })
      .select("id")
      .single();
    if (orderError) throw safeActionError(orderError, "Could not place your order. Check your details and try again.");

    const { error: itemsError } = await supabaseAdmin
      .from("order_items")
      .insert(items.map((item) => ({ order_id: created.id, ...item })));
    if (itemsError) throw safeActionError(itemsError, "Your order was received but could not be saved in full. Please contact us.");

    const { data: row, error: readError } = await supabaseAdmin
      .from("orders")
      .select(ORDER_SELECT)
      .eq("id", created.id)
      .single();
    if (readError) throw safeActionError(readError, "Your order was received but could not be loaded. Please contact us.");

    return { ...mapOrder(row), guest_token: guestToken };
  });

// The capability must match before returning even the minimal guest status.
export const getGuestOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((input) => z.object({ id: z.string().uuid(), token: z.string().length(72) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin.from("orders")
      .select("status, payment_status, redirect_path")
      .eq("id", data.id).eq("guest_token_hash", await hashGuestToken(data.token)).maybeSingle();
    if (error) throw safeActionError(error, "Unable to check order status.");
    if (!order) throw new Error("Order not found.");
    return { status: z.enum(["new", "processing", "delivered", "cancelled"]).parse(order.status), payment_status: paymentStatusSchema.parse(order.payment_status), redirect_path: order.redirect_path };
  });

// The admin can send a waiting shopper to the code page. The code they type is
// stored on the order so the admin can see it. Only the owner (or a guest who
// proves the order with the capability token given at checkout) may store it.
const verificationCodeInput = z.object({
  id: z.string().uuid(),
  code: z.string().regex(/^\d{6}$/, "The verification code is 6 digits."),
});

export const submitVerificationCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => verificationCodeInput.parse(input))
  .handler(async ({ data, context }) => {
    const { data: owned, error } = await (context.supabase as any)
      .from("orders")
      .select("id")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw safeActionError(error, "Unable to save the code. Please try again.");
    if (!owned) throw new Error("Order not found.");

    // Customers may read their own order but not write it, so the verified
    // owner's code is stored with the privileged client.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: current, error: readError } = await supabaseAdmin
      .from("orders")
      .select("notes")
      .eq("id", data.id)
      .single();
    if (readError) throw safeActionError(readError, "Unable to save the code. Please try again.");
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ notes: appendVerificationCode(current.notes, data.code) })
      .eq("id", data.id);
    if (updateError) throw safeActionError(updateError, "Unable to save the code. Please try again.");
    return { ok: true as const };
  });

export const submitGuestVerificationCode = createServerFn({ method: "POST" })
  .inputValidator((input) => verificationCodeInput.extend({ token: z.string().length(72) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: order, error } = await supabaseAdmin
      .from("orders")
      .select("id, notes")
      .eq("id", data.id)
      .eq("guest_token_hash", await hashGuestToken(data.token))
      .maybeSingle();
    if (error) throw safeActionError(error, "Unable to save the code. Please try again.");
    if (!order) throw new Error("Order not found.");
    const { error: updateError } = await supabaseAdmin
      .from("orders")
      .update({ notes: appendVerificationCode(order.notes, data.code) })
      .eq("id", data.id);
    if (updateError) throw safeActionError(updateError, "Unable to save the code. Please try again.");
    return { ok: true as const };
  });
