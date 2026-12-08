import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { safeActionError } from "@/lib/safe-error";

export type CartLineDTO = {
  id: string;
  product_id: string;
  quantity: number;
  product: {
    slug: string;
    name_ar: string;
    name_en: string;
    price_fils: number;
    compare_at_fils: number | null;
    image_key: string;
    size_ar: string | null;
    size_en: string | null;
  };
};

export const getCart = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("cart_items")
      .select(
        "id, product_id, quantity, products!inner(slug, name_ar, name_en, price_fils, compare_at_fils, image_key, size_ar, size_en)",
      )
      .eq("user_id", context.userId)
      .order("created_at", { ascending: true });
    if (error) throw safeActionError(error, "Unable to load your cart. Please try again.");
    return (data ?? []).map((r: any) => ({
      id: r.id,
      product_id: r.product_id,
      quantity: r.quantity,
      product: r.products,
    })) as CartLineDTO[];
  });

export const addToCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ product_id: z.string().uuid(), quantity: z.number().int().min(1).default(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("user_id", context.userId)
      .eq("product_id", data.product_id)
      .maybeSingle();
    if (existing) {
      const { error } = await context.supabase
        .from("cart_items")
        .update({ quantity: existing.quantity + data.quantity, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
      if (error) throw safeActionError(error, "Unable to update your cart. Please try again.");
    } else {
      const { error } = await context.supabase
        .from("cart_items")
        .insert({ user_id: context.userId, product_id: data.product_id, quantity: data.quantity });
      if (error) throw safeActionError(error, "Unable to add this product to your cart. Please try again.");
    }
    return { ok: true };
  });

export const updateCartQty = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), quantity: z.number().int().min(1) }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("cart_items")
      .update({ quantity: data.quantity, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw safeActionError(error, "Unable to update your cart. Please try again.");
    return { ok: true };
  });

export const removeFromCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("cart_items").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw safeActionError(error, "Unable to remove this item. Please try again.");
    return { ok: true };
  });

export type WishlistItemDTO = {
  id: string;
  product_id: string;
  product: {
    slug: string;
    name_ar: string;
    name_en: string;
    price_fils: number;
    compare_at_fils: number | null;
    image_key: string;
  };
};

export const getWishlist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("wishlist_items")
      .select("id, product_id, products!inner(slug, name_ar, name_en, price_fils, compare_at_fils, image_key)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw safeActionError(error, "Unable to load your wishlist. Please try again.");
    return (data ?? []).map((r: any) => ({ id: r.id, product_id: r.product_id, product: r.products })) as WishlistItemDTO[];
  });

export const toggleWishlist = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ product_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: existing, error: lookupError } = await context.supabase
      .from("wishlist_items")
      .select("id")
      .eq("user_id", context.userId)
      .eq("product_id", data.product_id)
      .maybeSingle();
    if (lookupError) throw safeActionError(lookupError, "Unable to update your wishlist. Please try again.");
    if (existing) {
      const { error } = await context.supabase
        .from("wishlist_items")
        .delete()
        .eq("id", existing.id)
        .eq("user_id", context.userId);
      if (error) throw safeActionError(error, "Unable to update your wishlist. Please try again.");
      return { in: false };
    }
    const { error } = await context.supabase
      .from("wishlist_items")
      .insert({ user_id: context.userId, product_id: data.product_id });
    if (error) throw safeActionError(error, "Unable to update your wishlist. Please try again.");
    return { in: true };
  });
