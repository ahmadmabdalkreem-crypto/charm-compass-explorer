import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef } from "react";
import { Search, X } from "lucide-react";
import { z } from "zod";
import { listBrands, listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { useLang } from "@/lib/i18n";
import productsHero from "@/assets/products-hero.jpg";
import { filterAndSortProducts, type CatalogSort } from "@/lib/catalog-view";

const brandsQO = queryOptions({ queryKey: ["brands"], queryFn: () => listBrands() });
const productsQO = (brand?: string) =>
  queryOptions({
    queryKey: ["products", { brand: brand ?? null }],
    queryFn: () => listProducts({ data: brand ? { brand } : {} }),
  });

const sortSchema = z.enum(["featured", "price-asc", "price-desc", "name"]);

const searchSchema = z.object({
  brand: z.string().optional(),
  q: z.string().optional(),
  sort: sortSchema.optional(),
  focus: z.literal("search").optional(),
});

export const Route = createFileRoute("/products/")({
  head: () => ({
    meta: [
      { title: "كل المنتجات · All Products — الروضتين" },
      { name: "description", content: "تشكيلة كاملة من مياه الروضتين وعلاماتها التجارية بأحجام متنوعة. الروضتين، أبيار، وطني، بلوم، ومشروب بارد." },
      { property: "og:title", content: "كل المنتجات · Rawdatain" },
      { property: "og:description", content: "Browse the full Rawdatain catalog: cases, singles, glass, and chilled drinks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search) => searchSchema.parse(search),
  loaderDeps: ({ search: { brand } }) => ({ brand }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(brandsQO),
      context.queryClient.ensureQueryData(productsQO(deps.brand)),
    ]);
  },
  component: ProductsPage,
  errorComponent: ({ error, reset }) => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">تعذر تحميل المنتجات · Could not load products</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
      <button
        onClick={reset}
        className="mt-5 rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10"
      >
        إعادة المحاولة · Try again
      </button>
    </div>
  ),
});

function ProductsPage() {
  const { lang, t } = useLang();
  const { brand, q = "", sort: selectedSort, focus } = Route.useSearch();
  const sort: CatalogSort = selectedSort ?? "featured";
  const navigate = Route.useNavigate();
  const searchInput = useRef<HTMLInputElement>(null);
  const listBrandsFn = useServerFn(listBrands);
  const listProductsFn = useServerFn(listProducts);
  const { data: brands } = useSuspenseQuery({ ...brandsQO, queryFn: () => listBrandsFn() });
  const { data: products } = useSuspenseQuery({
    ...productsQO(brand),
    queryFn: () => listProductsFn({ data: brand ? { brand } : {} }),
  });
  const visibleProducts = useMemo(() => filterAndSortProducts(products, q, sort), [products, q, sort]);
  const hasFilters = Boolean(q.trim()) || sort !== "featured";

  useEffect(() => {
    if (focus !== "search") return;
    // Give the router's post-navigation focus handling a moment, then focus the field.
    const timer = window.setTimeout(() => searchInput.current?.focus(), 250);
    return () => window.clearTimeout(timer);
  }, [focus]);

  function setQuery(value: string) {
    navigate({
      to: "/products",
      search: (prev) => ({ ...prev, q: value || undefined, focus: undefined }),
      replace: true,
      resetScroll: false,
    });
  }

  function setSort(value: CatalogSort) {
    navigate({
      to: "/products",
      search: (prev) => ({
        ...prev,
        sort: value === "featured" ? undefined : value,
        focus: undefined,
      }),
      replace: true,
      resetScroll: false,
    });
  }

  function resetAll() {
    navigate({ to: "/products", search: {}, replace: true, resetScroll: false });
  }

  const countLabel =
    lang === "ar"
      ? `${visibleProducts.length} منتج`
      : `${visibleProducts.length} ${visibleProducts.length === 1 ? "product" : "products"}`;
  const totalLabel =
    visibleProducts.length === products.length
      ? ""
      : lang === "ar"
        ? ` من أصل ${products.length}`
        : ` of ${products.length}`;

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 -z-10">
          <img src={productsHero} alt="" className="h-full w-full object-cover opacity-40" width={1920} height={900} />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/40" />
        </div>
        <div className="container-page py-8 sm:py-12">
          <div className="text-xs uppercase tracking-widest text-gold">{t("تصفّح التشكيلة", "Catalog")}</div>
          <h1 className="mt-2 font-display text-4xl md:text-6xl">{t("كل المنتجات", "All products")}</h1>
          <p className="mt-3 max-w-xl text-sm text-muted-foreground md:text-base">
            {t(
              "تشكيلة كاملة من مياه الروضتين وعلاماتها التجارية بأحجام متنوعة.",
              "The full Rawdatain range across every brand and size.",
            )}
          </p>
        </div>
      </section>

      <section className="container-page py-10">
        <div className="mb-6 flex flex-wrap items-center gap-2 overflow-x-auto">
          <Link
            to="/products"
            search={(prev) => ({ ...prev, brand: undefined })}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
              !brand ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {t("كل المنتجات", "All")}
          </Link>
          {brands.map((b) => (
            <Link
              key={b.id}
              to="/products"
              search={(prev) => ({ ...prev, brand: b.slug })}
              className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
                brand === b.slug ? "bg-foreground text-background" : "border border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {lang === "ar" ? b.name_ar : b.name_en}
            </Link>
          ))}
        </div>
        <div className="mb-6 grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={searchInput}
              type="search"
              value={q}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("ابحث بالمنتج أو العلامة أو الحجم…", "Search by product, brand, or size…")}
              aria-label={t("البحث في المنتجات", "Search products")}
              autoComplete="off"
              autoFocus={focus === "search"}
              className="w-full rounded-xl border border-border bg-card/40 py-3 pe-11 ps-11 text-sm outline-none transition placeholder:text-muted-foreground focus:border-gold"
            />
            {q && <button type="button" onClick={() => setQuery("")} aria-label={t("مسح البحث", "Clear search")} className="absolute end-3 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><X className="h-4 w-4" /></button>}
          </div>
          <select value={sort} onChange={(event) => setSort(event.target.value as CatalogSort)} aria-label={t("ترتيب المنتجات", "Sort products")} className="rounded-xl border border-border bg-card/40 px-4 py-3 text-sm outline-none focus:border-gold">
            <option value="featured">{t("الترتيب: المقترح", "Sort: Featured")}</option>
            <option value="price-asc">{t("السعر: من الأقل", "Price: Low to high")}</option>
            <option value="price-desc">{t("السعر: من الأعلى", "Price: High to low")}</option>
            <option value="name">{t("الاسم: أبجدي", "Name: Alphabetical")}</option>
          </select>
        </div>
        <div className="mb-6 flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span aria-live="polite">{countLabel}{totalLabel}</span>
          {hasFilters && <button type="button" onClick={resetAll} className="text-xs text-gold hover:underline">{t("إعادة ضبط النتائج", "Reset results")}</button>}
        </div>
        {visibleProducts.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {visibleProducts.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        ) : (
          <div className="rounded-3xl border border-border/60 bg-card/40 px-6 py-16 text-center">
            <Search className="mx-auto h-9 w-9 text-gold" />
            <h2 className="mt-4 text-2xl">{t("لا توجد نتائج مطابقة", "No matching products")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{t("جرّب اسماً أو حجماً مختلفاً، أو امسح البحث والعلامة لعرض كل المنتجات.", "Try another name or size, or clear the search and brand to see all products.")}</p>
            <button type="button" onClick={resetAll} className="mt-6 rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10">{t("عرض كل المنتجات", "Show all products")}</button>
          </div>
        )}
      </section>
    </>
  );
}
