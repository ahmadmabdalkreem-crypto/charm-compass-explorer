import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { paymentStatusSchema } from "@/lib/order-payment";
import { productPriceFilsSchema } from "@/lib/product-validation";
import { safeActionError } from "@/lib/safe-error";
import { orderDestinationSchema } from "@/lib/order-routing";

async function ensureAdmin(context: any) {
  const { data, error } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) throw safeActionError(error, "Unable to verify admin access.");
  if (!data) throw new Error("Forbidden: admin only");
}

export const checkIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "admin")
      .maybeSingle();
    return { isAdmin: !!data };
  });

const productSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(1),
  brand_id: z.string().uuid(),
  name_ar: z.string().min(1),
  name_en: z.string().min(1),
  description_ar: z.string().nullable().optional(),
  description_en: z.string().nullable().optional(),
  size_ar: z.string().nullable().optional(),
  size_en: z.string().nullable().optional(),
  price_fils: productPriceFilsSchema,
  compare_at_fils: z.number().int().nonnegative().nullable().optional(),
  image_key: z.string().min(1),
  is_featured: z.boolean().optional(),
  is_bestseller: z.boolean().optional(),
  sort_order: z.number().int().optional(),
});

export const upsertProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => productSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("products").upsert(data);
    if (error) throw safeActionError(error, "Unable to save this product. Check the details and try again.");
    return { ok: true };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("products").delete().eq("id", data.id);
    if (error) throw safeActionError(error, "Unable to delete this product. It may be linked to existing orders.");
    return { ok: true };
  });

const brandSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(1),
  name_ar: z.string().min(1),
  name_en: z.string().min(1),
  tagline_ar: z.string().nullable().optional(),
  tagline_en: z.string().nullable().optional(),
  description_ar: z.string().nullable().optional(),
  description_en: z.string().nullable().optional(),
  image_key: z.string().min(1),
  sort_order: z.number().int().optional(),
});

export const upsertBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => brandSchema.parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("brands").upsert(data);
    if (error) throw safeActionError(error, "Unable to save brand. Check the details and try again.");
    return { ok: true };
  });

export const deleteBrand = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await context.supabase.from("brands").delete().eq("id", data.id);
    if (error) throw safeActionError(error, "Unable to delete this brand. Move or delete its products first.");
    return { ok: true };
  });

export const adminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const [products, brands, carts, wishes] = await Promise.all([
      context.supabase.from("products").select("id", { count: "exact", head: true }),
      context.supabase.from("brands").select("id", { count: "exact", head: true }),
      context.supabase.from("cart_items").select("id", { count: "exact", head: true }),
      context.supabase.from("wishlist_items").select("id", { count: "exact", head: true }),
    ]);
    return {
      products: products.count ?? 0,
      brands: brands.count ?? 0,
      cartItems: carts.count ?? 0,
      wishlistItems: wishes.count ?? 0,
    };
  });

const ADMIN_ORDER_SELECT =
  "id, order_number, user_id, customer_name, phone, area, block, street, house, notes, payment_method, payment_status, status, subtotal_fils, delivery_fils, total_fils, created_at, redirect_path, gateway, order_items(id, product_id, name_ar, name_en, unit_price_fils, quantity)";

export const listAdminOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await ensureAdmin(context);
    const { data, error } = await (context.supabase as any)
      .from("orders")
      .select(ADMIN_ORDER_SELECT)
      .order("created_at", { ascending: false })
      .limit(250);
    if (error) throw safeActionError(error, "Unable to load orders. Please try again.");
    return (data ?? []).map((row: any) => ({ ...row, items: row.order_items ?? [] }));
  });

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(["new", "processing", "delivered", "cancelled"]),
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await (context.supabase as any)
      .from("orders")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw safeActionError(error, "Unable to update this order. Please try again.");
    return { ok: true };
  });

export const updateOrderPaymentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) =>
    z.object({
      id: z.string().uuid(),
      payment_status: paymentStatusSchema,
    }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { data: order, error: readError } = await (context.supabase as any)
      .from("orders")
      .select("user_id")
      .eq("id", data.id)
      .maybeSingle();
    if (readError || !order) throw new Error("Order not found.");
    if (order.user_id === context.userId) {
      throw new Error("You cannot change the payment status of your own order.");
    }
    const { error } = await (context.supabase as any)
      .from("orders")
      .update({ payment_status: data.payment_status, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw safeActionError(error, "Unable to update the payment status. Please try again.");
    return { ok: true };
  });

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { error } = await (context.supabase as any).from("orders").delete().eq("id", data.id);
    if (error) throw safeActionError(error, "Unable to delete this order. Please try again.");
    return { ok: true };
  });

export const directOrderCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid(), path: orderDestinationSchema.nullable() }).parse(input))
  .handler(async ({ data, context }) => {
    await ensureAdmin(context);
    const { data: order, error } = await context.supabase.from("orders")
      .update({ redirect_path: data.path, updated_at: new Date().toISOString() })
      .eq("id", data.id).eq("payment_status", "pending").neq("payment_method", "cod")
      .select("id").maybeSingle();
    if (error) throw safeActionError(error, "Unable to direct customer.");
    if (!order) throw new Error("Only orders awaiting verification can be directed.");
    return { ok: true };
  });
