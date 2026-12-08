import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { paymentMethodSchema, type PaymentMethod, type PaymentStatus } from "@/lib/order-payment";
import { safeActionError } from "@/lib/safe-error";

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
};

const ORDER_SELECT =
  "id, order_number, user_id, customer_name, phone, area, block, street, house, notes, payment_method, payment_status, status, subtotal_fils, delivery_fils, total_fils, created_at, order_items(id, product_id, name_ar, name_en, unit_price_fils, quantity)";

export function mapOrder(row: any): OrderDTO {
  return { ...row, items: row.order_items ?? [] } as OrderDTO;
}

const checkoutSchema = z.object({
  customer_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  area: z.string().trim().min(2).max(120),
  block: z.string().trim().min(1).max(40),
  street: z.string().trim().min(1).max(160),
  house: z.string().trim().min(1).max(40),
  notes: z.string().trim().max(500).optional(),
  payment_method: paymentMethodSchema,
});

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

export const listMyOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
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
