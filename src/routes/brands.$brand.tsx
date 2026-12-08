import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBrand, listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { useLang } from "@/lib/i18n";
import { img } from "@/lib/images";

const brandQO = (slug: string) =>
  queryOptions({ queryKey: ["brand", slug], queryFn: () => getBrand({ data: { slug } }) });
const productsQO = (brand: string) =>
  queryOptions({ queryKey: ["products", { brand }], queryFn: () => listProducts({ data: { brand } }) });

export const Route = createFileRoute("/brands/$brand")({
  loader: async ({ context, params }) => {
    const b = await context.queryClient.ensureQueryData(brandQO(params.brand));
    if (!b) throw notFound();
    await context.queryClient.ensureQueryData(productsQO(params.brand));
    return b;
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name_ar} · ${loaderData.name_en} — الروضتين` },
          { name: "description", content: loaderData.description_ar ?? "" },
          { property: "og:title", content: loaderData.name_ar },
          { property: "og:description", content: loaderData.description_en ?? "" },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary" },
        ]
      : [{ title: "العلامة غير موجودة · Brand not found" }, { name: "robots", content: "noindex" }],
  }),
  component: BrandPage,
  notFoundComponent: () => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">لم نعثر على هذه العلامة · Brand not found</h1>
      <Link to="/products" className="mt-4 inline-block text-gold underline">كل المنتجات · All products</Link>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">تعذر تحميل العلامة · Could not load this brand</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
      <button onClick={reset} className="mt-5 rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10">
        إعادة المحاولة · Try again
      </button>
    </div>
  ),
});

function BrandPage() {
  const { brand } = Route.useParams();
  const { lang, t } = useLang();
  const getBrandFn = useServerFn(getBrand);
  const listProductsFn = useServerFn(listProducts);
  const { data: b } = useSuspenseQuery({ ...brandQO(brand), queryFn: () => getBrandFn({ data: { slug: brand } }) });
  const { data: products } = useSuspenseQuery({ ...productsQO(brand), queryFn: () => listProductsFn({ data: { brand } }) });
  if (!b) return null;

  return (
    <>
      <section className="relative isolate overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 -z-10">
          <img src={img(b.image_key)} alt="" fetchPriority="high" className="h-full w-full object-cover opacity-40" width={1920} height={900} />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/50" />
        </div>
        <div className="container-page py-8 sm:py-12">
          <nav aria-label={t("مسار التصفح", "Breadcrumb")} className="mb-5 flex items-center gap-2 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-gold">{t("الرئيسية", "Home")}</Link><span aria-hidden="true">/</span>
            <Link to="/products" className="hover:text-gold">{t("كل المنتجات", "All products")}</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{lang === "ar" ? b.name_ar : b.name_en}</span>
          </nav>
          <div className="text-xs uppercase tracking-widest text-gold">{t("علامة تجارية", "Brand")}</div>
          <h1 className="mt-2 font-display text-4xl md:text-6xl">{lang === "ar" ? b.name_ar : b.name_en}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">{lang === "ar" ? b.tagline_ar : b.tagline_en}</p>
          {(b.description_ar || b.description_en) && (
            <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
              {lang === "ar" ? b.description_ar : b.description_en}
            </p>
          )}
        </div>
      </section>

      <section className="container-page py-6 sm:py-10">
        <div className="mb-5 flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
          {lang === "ar"
            ? `${products.length} منتج`
            : `${products.length} ${products.length === 1 ? "product" : "products"}`}
          </span>
          <Link to="/products" search={{ brand }} className="inline-flex min-h-11 items-center rounded-full border border-border bg-card px-4 text-xs font-medium text-foreground hover:border-gold">
            {t("بحث وترتيب المنتجات", "Search & sort")}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>
    </>
  );
}
