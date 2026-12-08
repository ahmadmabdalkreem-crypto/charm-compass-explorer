export type CatalogSort = "featured" | "price-asc" | "price-desc" | "name";

export type CatalogViewProduct = {
  slug: string;
  name_ar: string;
  name_en: string;
  brand_name_ar: string;
  brand_name_en: string;
  size_ar: string | null;
  size_en: string | null;
  price_fils: number;
  sort_order: number;
};

export function filterAndSortProducts<T extends CatalogViewProduct>(
  products: T[],
  query: string,
  sort: CatalogSort,
): T[] {
  const normalizedQuery = query.trim().toLocaleLowerCase("ar");
  const filtered = normalizedQuery
    ? products.filter((product) =>
        [
          product.name_ar,
          product.name_en,
          product.brand_name_ar,
          product.brand_name_en,
          product.size_ar ?? "",
          product.size_en ?? "",
          product.slug,
        ].some((value) => value.toLocaleLowerCase("ar").includes(normalizedQuery)),
      )
    : [...products];

  return filtered.sort((a, b) => {
    if (sort === "price-asc") return a.price_fils - b.price_fils;
    if (sort === "price-desc") return b.price_fils - a.price_fils;
    if (sort === "name") return a.name_ar.localeCompare(b.name_ar, "ar");
    return a.sort_order - b.sort_order || a.name_ar.localeCompare(b.name_ar, "ar");
  });
}
