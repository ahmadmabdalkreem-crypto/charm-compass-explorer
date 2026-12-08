import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";

function publicClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

export type BrandDTO = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  tagline_ar: string | null;
  tagline_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  image_key: string;
  sort_order: number;
};

export type ProductDTO = {
  id: string;
  slug: string;
  brand_id: string;
  brand_slug: string;
  brand_name_ar: string;
  brand_name_en: string;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  size_ar: string | null;
  size_en: string | null;
  price_fils: number;
  compare_at_fils: number | null;
  image_key: string;
  sort_order: number;
  is_featured: boolean;
  is_bestseller: boolean;
};

export const listBrands = createServerFn({ method: "GET" }).handler(async () => {
  const sb = publicClient();
  const { data, error } = await sb
    .from("brands")
    .select("id, slug, name_ar, name_en, tagline_ar, tagline_en, description_ar, description_en, image_key, sort_order")
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as BrandDTO[];
});

export const getBrand = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: row, error } = await sb
      .from("brands")
      .select("id, slug, name_ar, name_en, tagline_ar, tagline_en, description_ar, description_en, image_key, sort_order")
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (row ?? null) as BrandDTO | null;
  });

async function mapProducts(rows: any[]): Promise<ProductDTO[]> {
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    brand_id: r.brand_id,
    brand_slug: r.brands?.slug ?? "",
    brand_name_ar: r.brands?.name_ar ?? "",
    brand_name_en: r.brands?.name_en ?? "",
    name_ar: r.name_ar,
    name_en: r.name_en,
    description_ar: r.description_ar,
    description_en: r.description_en,
    size_ar: r.size_ar,
    size_en: r.size_en,
    price_fils: r.price_fils,
    compare_at_fils: r.compare_at_fils,
    image_key: r.image_key,
    sort_order: r.sort_order,
    is_featured: r.is_featured,
    is_bestseller: r.is_bestseller,
  }));
}

export const listProducts = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z
      .object({
        brand: z.string().optional(),
        featured: z.boolean().optional(),
        bestseller: z.boolean().optional(),
        limit: z.number().int().positive().max(100).optional(),
      })
      .parse(d ?? {}),
  )
  .handler(async ({ data }) => {
    const sb = publicClient();
    let q = sb
      .from("products")
      .select(
        "id, slug, brand_id, name_ar, name_en, description_ar, description_en, size_ar, size_en, price_fils, compare_at_fils, image_key, is_featured, is_bestseller, sort_order, brands!inner(slug, name_ar, name_en)",
      )
      .order("sort_order", { ascending: true });
    if (data.brand) q = q.eq("brands.slug", data.brand);
    if (data.featured) q = q.eq("is_featured", true);
    if (data.bestseller) q = q.eq("is_bestseller", true);
    if (data.limit) q = q.limit(data.limit);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return mapProducts(rows ?? []);
  });

export const getProduct = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }) => {
    const sb = publicClient();
    const { data: row, error } = await sb
      .from("products")
      .select(
        "id, slug, brand_id, name_ar, name_en, description_ar, description_en, size_ar, size_en, price_fils, compare_at_fils, image_key, is_featured, is_bestseller, sort_order, brands!inner(slug, name_ar, name_en)",
      )
      .eq("slug", data.slug)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) return null;
    const [p] = await mapProducts([row]);
    return p;
  });
