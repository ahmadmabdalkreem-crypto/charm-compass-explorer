import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Truck, ShieldCheck, Recycle, Check } from "lucide-react";
import { listBrands, listProducts } from "@/lib/catalog.functions";
import { ProductCard } from "@/components/site/ProductCard";
import { useLang } from "@/lib/i18n";
import { img } from "@/lib/images";
import heroBottle from "@/assets/ref/hero_bottle.png";
import bRawdatain from "@/assets/ref/brand_rawdatain.png";
import bAbyar from "@/assets/ref/brand_abyar.png";
import bWatani from "@/assets/ref/brand_watani.png";
import bBloom from "@/assets/ref/brand_bloom.png";
import bBared from "@/assets/ref/brand_bared.png";

const BRAND_LOGOS: Record<string, string> = { rawdatain: bRawdatain, abyar: bAbyar, watani: bWatani, bloom: bBloom, bared: bBared };

const brandsQO = queryOptions({ queryKey: ["brands"], queryFn: () => listBrands() });
const bestsellersQO = queryOptions({
  queryKey: ["products", { bestseller: true, limit: 8 }],
  queryFn: () => listProducts({ data: { bestseller: true, limit: 8 } }),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "الروضتين · Rawdatain — مياه طبيعية من قلب الكويت" },
      { name: "description", content: "تسوّق مياه الروضتين وعلاماتها التجارية: أبيار، وطني، بلوم الزجاجية، ومشروب بارد. توصيل مجاني في جميع مناطق الكويت." },
      { property: "og:title", content: "الروضتين · Rawdatain — مياه طبيعية من قلب الكويت" },
      { property: "og:description", content: "تسوّق مياه الروضتين وعلاماتها التجارية: أبيار، وطني، بلوم الزجاجية، ومشروب بارد. توصيل مجاني في جميع مناطق الكويت." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(brandsQO),
      context.queryClient.ensureQueryData(bestsellersQO),
    ]);
  },
  component: HomePage,
  errorComponent: ({ error, reset }) => (
    <div className="container-page py-20 text-center">
      <h1 className="text-2xl">تعذر تحميل الصفحة · Could not load this page</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
      <button onClick={reset} className="mt-5 rounded-full border border-gold/50 px-6 py-2.5 text-sm text-gold hover:bg-gold/10">
        إعادة المحاولة · Try again
      </button>
    </div>
  ),
});

function HomePage() {
  const { lang, t } = useLang();
  const listBrandsFn = useServerFn(listBrands);
  const listProductsFn = useServerFn(listProducts);
  const { data: brands } = useSuspenseQuery({ ...brandsQO, queryFn: () => listBrandsFn() });
  const { data: bestsellers } = useSuspenseQuery({
    ...bestsellersQO,
    queryFn: () => listProductsFn({ data: { bestseller: true, limit: 8 } }),
  });

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-linear-to-b from-secondary to-background">
        <div className="container-page grid items-center gap-10 py-14 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] md:py-24">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              {t("توصيل في جميع مناطق الكويت منذ 1980", "Delivering across Kuwait since 1980")}
            </div>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.1] md:text-6xl">
              {lang === "ar" ? (
                <>مياه من باطن الكويت الجوفي، <em className="text-gold">تُعبَّأ بعناية.</em></>
              ) : (
                <>Water from Kuwait&apos;s own aquifer, <em className="text-gold">bottled with care.</em></>
              )}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground md:text-lg">
              {t(
                "مستخرجة من حقل الروضتين على بُعد 100 كم شمال مدينة الكويت. مياه شكّلتها ملايين السنين من أمطار الصحراء والمعادن والزمن.",
                "Drawn from the Al-Rawdatain field 100 km north of Kuwait City. Water shaped over millions of years by desert rain, minerals, and time.",
              )}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/products" className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-base font-semibold text-gold-foreground shadow-lg ring-8 ring-accent transition hover:opacity-90">
                {t("تسوّق الآن", "Shop now")}
                <ArrowLeft className={"h-4 w-4 " + (lang === "en" ? "rotate-180" : "")} />
              </Link>
              <Link to="/story" className="inline-flex items-center rounded-full border border-border bg-card px-6 py-3 text-base font-semibold hover:bg-secondary">
                {t("قصتنا", "Our story")}
              </Link>
            </div>
            <div className="mt-7 flex flex-wrap gap-6 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-gold" /><b className="text-foreground">NSF</b> {t("معتمدة", "certified")}</span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-gold" /><b className="text-foreground">ISO 22000</b></span>
              <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4 text-gold" />{t("PET قابل للتدوير 100%", "100% recyclable PET")}</span>
            </div>
          </div>
          <Link to="/products" className="relative mx-auto block w-full max-w-sm" aria-label={t("تسوّق الآن", "Shop now")}>
            <div className="absolute inset-6 rounded-full bg-card shadow-2xl" />
            <img src={heroBottle} alt={t("قارورة مياه الروضتين", "Rawdatain water bottle")} className="relative w-full" width={1024} height={1024} />
          </Link>
        </div>
      </section>

      {/* Brands */}
      <section className="container-page py-20">
        <div className="text-xs font-semibold uppercase tracking-widest text-gold">{t("تسوّق حسب العائلة", "Shop by family")}</div>
        <h2 className="mt-2 text-3xl font-semibold md:text-5xl">{t("استعرض علاماتنا التجارية", "Explore our brands")}</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          {t("من الزجاج الفاخر للضيافة إلى عبوات المنزل اليومية. لكل علامة لحظتها.", "From premium glass for hospitality to everyday household packs. Each brand serves a moment.")}
        </p>
        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {brands.map((b) => (
            <Link key={b.id} to="/brands/$brand" params={{ brand: b.slug }} className="group rounded-2xl border border-border bg-secondary p-4 transition hover:-translate-y-1 hover:shadow-lg">
              <div className="aspect-square">
                <img src={BRAND_LOGOS[b.slug] ?? img(b.image_key)} alt={lang === "ar" ? b.name_ar : b.name_en} className="h-full w-full object-contain transition group-hover:scale-105" loading="lazy" width={512} height={512} />
              </div>
              <div className="mt-2 text-center text-xs text-muted-foreground">{lang === "ar" ? b.tagline_ar : b.tagline_en}</div>
            </Link>
          ))}
        </div>
      </section>

      {/* Bestsellers */}
      <section className="container-page py-10">
        <div className="mb-8 flex items-end justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-widest text-gold">{t("الأكثر طلبًا الآن", "Trending now")}</div>
            <h2 className="mt-2 text-3xl md:text-4xl">{t("الأكثر مبيعًا هذا الأسبوع.", "Bestsellers this week.")}</h2>
          </div>
          <Link to="/products" className="text-sm text-muted-foreground hover:text-foreground">
            {t("عرض جميع المنتجات →", "View all products →")}
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {bestsellers.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Certifications */}
      <section className="border-y border-border bg-card py-10">
        <div className="container-page">
          <div className="text-center text-xs font-semibold uppercase tracking-widest text-muted-foreground">{t("معتمدة وموثوقة من", "Certified and trusted by")}</div>
          <div className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
            {[["NSF", "NSF International", t("سلامة الغذاء والمياه", "Food & Water Safety")], ["ISO", "ISO 22000", t("إدارة سلامة الغذاء", "Food Safety Mgmt.")], ["KS", t("المواصفات الكويتية", "Kuwait Standards"), t("معتمدة من KUCAS", "KUCAS Approved")], ["PET", t("قابلة للتدوير 100%", "100% Recyclable"), t("عبوات PET", "PET Packaging")]].map(([k, n, d]) => (
              <div key={k} className="flex items-center gap-3">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{k}</div>
                <div className="min-w-0"><div className="font-semibold">{n}</div><div className="text-xs text-muted-foreground">{d}</div></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Source */}
      <section id="our-story" className="container-page grid gap-10 py-20 md:grid-cols-2">
        <div>
          <div className="text-xs font-semibold uppercase tracking-widest text-gold">{t("مصدرنا", "Our source")}</div>
          <h2 className="mt-2 text-3xl font-semibold md:text-5xl">{t("أكثر من أربعة عقود. حقل واحد. صباحات لا تُحصى.", "More than four decades. One aquifer. Countless mornings.")}</h2>
        </div>
        <div>
          <p className="leading-7 text-muted-foreground">{t("من حقل الروضتين للمياه المعدنية الطبيعية، على بُعد 100 كيلومتر شمال مدينة الكويت، منذ عام 1980. المياه التي تشربها اليوم هي نفسها التي تترشّح عبر طبقات الحجر الرملي منذ ملايين السنين، فتتمعدن طبيعيًا قبل أن تصل إلى القارورة.", "From the Al-Rawdatain natural mineral water field, 100 kilometres north of Kuwait City, since 1980. The water you drink today has been filtering through layers of Pleistocene sandstone for millions of years, naturally mineralised before it ever reaches a bottle.")}</p>
          <div className="mt-8 grid grid-cols-3 gap-4">
            {[["1980", t("التأسيس", "Founded")], ["36", t("منتجًا", "Products")], ["50km²", t("مساحة الحقل", "Source field")]].map(([v, l]) => (
              <div key={l}><div className="font-display text-3xl font-semibold text-gold">{v}</div><div className="text-xs uppercase tracking-widest text-muted-foreground">{l}</div></div>
            ))}
          </div>
          <Link to="/story" className="mt-8 inline-flex rounded-full border border-border px-5 py-2.5 font-semibold hover:bg-secondary">{t("اقرأ قصتنا كاملة", "Read our full story")}</Link>
        </div>
      </section>

      {/* Delivery banner */}
      <section className="container-page py-20">
        <div className="grid gap-6 rounded-3xl border border-border/60 bg-card/50 p-8 md:grid-cols-3 md:p-12">
          <div className="flex items-start gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gold text-gold-foreground">
              <Truck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">{t("توصيل مجاني", "Free delivery")}</div>
              <div className="mt-1 text-sm text-muted-foreground">{t("للطلبات فوق 20 د.ك في جميع مناطق الكويت", "On orders over 20 KWD, everywhere in Kuwait")}</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gold text-gold-foreground">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">{t("جودة معتمدة", "Certified quality")}</div>
              <div className="mt-1 text-sm text-muted-foreground">NSF · ISO 22000</div>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-full bg-gold text-gold-foreground">
              <Recycle className="h-5 w-5" />
            </div>
            <div>
              <div className="font-semibold">{t("عبوات مستدامة", "Sustainable packaging")}</div>
              <div className="mt-1 text-sm text-muted-foreground">{t("PET قابل للتدوير 100%", "100% recyclable PET")}</div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
