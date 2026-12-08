import { Link } from "@tanstack/react-router";
import { useLang } from "@/lib/i18n";
import logo from "@/assets/ref/rawdatain_logo.png";

export function Footer() {
  const { t } = useLang();
  return (
    <footer className="mt-24 border-t border-border/60 bg-card/40">
      <div className="container-page grid gap-10 py-14 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <img src={logo} alt={t("الروضتين", "Al Rawdatain")} className="h-12 w-auto" width={1920} height={741} loading="lazy" />
          </div>
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            {t(
              "مياه معدنية طبيعية من حقل الروضتين شمال الكويت، تُعبّأ بعناية منذ 1980.",
              "Natural mineral water from the Rawdatain aquifer in northern Kuwait, bottled with care since 1980.",
            )}
          </p>
        </div>
        <div>
          <h4 className="text-sm font-semibold mb-3">{t("تسوّق", "Shop")}</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/products" className="hover:text-foreground">{t("كل المنتجات", "All products")}</Link></li>
            <li><Link to="/brands/$brand" params={{ brand: "rawdatain" }} className="hover:text-foreground">{t("الروضتين", "Rawdatain")}</Link></li>
            <li><Link to="/brands/$brand" params={{ brand: "bloom" }} className="hover:text-foreground">{t("بلوم زجاج", "Bloom Glass")}</Link></li>
            <li><Link to="/brands/$brand" params={{ brand: "bared" }} className="hover:text-foreground">{t("مشروب بارد", "Bared Drinks")}</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold mb-3">{t("الشركة", "Company")}</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/story" className="hover:text-foreground">{t("قصتنا", "Our story")}</Link></li>
            <li><span>{t("توصيل في جميع مناطق الكويت", "Delivery across Kuwait")}</span></li>
            <li><span>{t("خدمة العملاء 24/7", "Customer service 24/7")}</span></li>
          </ul>
        </div>
        <div>
          <h4 className="text-sm font-semibold mb-3">{t("الاعتمادات", "Certifications")}</h4>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="rounded-full border border-border px-3 py-1">NSF</span>
            <span className="rounded-full border border-border px-3 py-1">ISO 22000</span>
            <span className="rounded-full border border-border px-3 py-1">{t("PET قابل للتدوير 100%", "100% recyclable PET")}</span>
          </div>
        </div>
      </div>
      <div className="border-t border-border/40">
        <div className="container-page py-5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} {t("الروضتين — جميع الحقوق محفوظة", "Rawdatain — All rights reserved")}</span>
          <span>29.8°N 48.1°E · N. Kuwait</span>
        </div>
      </div>
    </footer>
  );
}
