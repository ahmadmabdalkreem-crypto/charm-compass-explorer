import { createFileRoute } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";
import heroBottle from "@/assets/hero-bottle.jpg";

export const Route = createFileRoute("/story")({
  head: () => ({
    meta: [
      { title: "قصتنا · Our Story — الروضتين" },
      { name: "description", content: "قصة الروضتين: مياه معدنية طبيعية من حقل الروضتين شمال الكويت، تُعبّأ بعناية منذ 1980." },
      { property: "og:title", content: "قصة الروضتين" },
      { property: "og:description", content: "Since 1980, bottled from Kuwait's Rawdatain aquifer." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StoryPage,
});

function StoryPage() {
  const { t } = useLang();
  return (
    <>
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 -z-10">
          <img src={heroBottle} alt="" className="h-full w-full object-cover opacity-30" width={1920} height={1280} />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-background/40" />
        </div>
        <div className="container-page py-28 text-center">
          <div className="text-xs uppercase tracking-widest text-gold">{t("قصتنا", "Our story")}</div>
          <h1 className="mx-auto mt-3 max-w-3xl font-display text-4xl md:text-6xl">
            {t("مياه شكّلتها ملايين السنين.", "Water shaped by millions of years.")}
          </h1>
        </div>
      </section>

      <section className="container-page py-16">
        <div className="mx-auto max-w-2xl space-y-6 text-base leading-relaxed text-muted-foreground">
          <p>
            {t(
              "منذ عام 1980، تستخرج الروضتين مياهها من حقل الروضتين الجوفي، على بُعد 100 كيلومتر شمال مدينة الكويت. مياه شكّلتها ملايين السنين من أمطار الصحراء والمعادن، ثم تُعبَّأ بعناية للوصول إلى بيوت الكويت.",
              "Since 1980, Rawdatain has drawn its water from the Rawdatain aquifer, 100km north of Kuwait City. Shaped by millions of years of desert rainfall and minerals, then bottled with care and delivered across Kuwait.",
            )}
          </p>
          <p>
            {t(
              "نلتزم بأعلى معايير الجودة العالمية: NSF، ISO 22000، وعبوات PET قابلة للتدوير بالكامل.",
              "We hold ourselves to the highest global standards: NSF, ISO 22000, and 100% recyclable PET packaging.",
            )}
          </p>
          <p>
            {t(
              "من زجاجات بلوم الفاخرة للضيافة إلى تشكيلة مشروب بارد المنعشة، تحكي كل علامة من علاماتنا لحظة مختلفة من يومك.",
              "From premium Bloom glass for hospitality to the refreshing Bared drinks range — every brand tells a different moment of your day.",
            )}
          </p>
        </div>
      </section>
    </>
  );
}
