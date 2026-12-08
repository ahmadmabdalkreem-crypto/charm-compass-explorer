import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Home, ShoppingBag, ShoppingCart, Heart, Search, User, LayoutDashboard, type LucideIcon } from "lucide-react";
import { useLang } from "@/lib/i18n";
import logo from "@/assets/ref/rawdatain_logo.png";
import { useAuth } from "@/hooks/use-auth";
import { getCart, getWishlist } from "@/lib/cart.functions";
import { checkIsAdmin } from "@/lib/admin.functions";

const BRAND_LINKS = [
  { slug: "rawdatain", ar: "الروضتين", en: "Rawdatain" },
  { slug: "abyar", ar: "أبيار", en: "Abyar" },
  { slug: "watani", ar: "وطني", en: "Watani" },
  { slug: "bloom", ar: "بلوم", en: "Bloom" },
  { slug: "bared", ar: "مشروب بارد", en: "Bared" },
] as const;

export function Header() {
  const { lang, setLang, t } = useLang();
  const { user } = useAuth();
  const getCartFn = useServerFn(getCart);
  const getWishlistFn = useServerFn(getWishlist);
  const checkAdminFn = useServerFn(checkIsAdmin);

  const { data: cart } = useQuery({
    queryKey: ["cart", user?.id ?? "anon"],
    queryFn: () => getCartFn(),
    enabled: !!user,
  });
  const { data: wishlist } = useQuery({
    queryKey: ["wishlist", user?.id ?? "anon"],
    queryFn: () => getWishlistFn(),
    enabled: !!user,
  });
  const { data: adminInfo } = useQuery({
    queryKey: ["is-admin", user?.id ?? "anon"],
    queryFn: () => checkAdminFn(),
    enabled: !!user,
  });
  const isAdmin = !!adminInfo?.isAdmin;

  const cartCount = cart?.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const wishCount = wishlist?.length ?? 0;

  return (
    <>
      <header className="sticky top-0 z-50 border-b border-border/60 bg-card/95 backdrop-blur">
        <div className="bg-topbar text-xs text-topbar-foreground">
          <div className="container-page flex items-center justify-center py-2 text-center sm:justify-between">
            <span>{t("توصيل في اليوم التالي في جميع أنحاء الكويت", "Next-day delivery across Kuwait")}</span>
            <span className="hidden md:inline">{t("مرحبًا بك في الروضتين — مياه طبيعية نقية من قلب الكويت", "Welcome to Rawdatain — pure natural water from the heart of Kuwait")}</span>
          </div>
        </div>
        <div className="container-page flex items-center justify-between gap-2 py-3 sm:gap-4 sm:py-4">
          <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2" aria-label={t("الروضتين — الرئيسية", "Rawdatain — Home")}>
            <img src={logo} alt={t("الروضتين", "Al Rawdatain")} className="h-10 w-auto sm:h-12" width={1920} height={741} />
          </Link>

          <nav className="hidden items-center gap-1 lg:flex" aria-label={t("التنقل الرئيسي", "Main navigation")}><Navigation /></nav>

          <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
            <button
              onClick={() => setLang(lang === "ar" ? "en" : "ar")}
              className="inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-md border border-border px-2 text-xs font-medium transition hover:bg-card sm:px-2.5"
              aria-label={lang === "ar" ? "Switch to English" : "التبديل إلى العربية"}
            >
              <span className="sm:hidden">{lang === "ar" ? "EN" : "ع"}</span>
              <span className="hidden items-center gap-1 sm:inline-flex">
                <span className={lang === "en" ? "rounded bg-foreground px-1.5 text-background" : ""}>EN</span>
                <span className="text-muted-foreground">·</span>
                <span className={lang === "ar" ? "rounded bg-foreground px-1.5 text-background" : ""}>عربي</span>
              </span>
            </button>
            <Link to="/products" search={{ focus: "search" }} className="grid h-11 w-11 place-items-center rounded-md hover:bg-card" aria-label={t("بحث", "Search")}><Search className="h-5 w-5" /></Link>
            <Link to="/wishlist" className="relative hidden h-11 w-11 place-items-center rounded-md hover:bg-card sm:grid" aria-label={t("المفضلة", "Wishlist")}>
              <Heart className="h-5 w-5" />
              {wishCount > 0 && <span className="absolute -top-0.5 -end-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">{wishCount}</span>}
            </Link>
            <Link to="/cart" className="relative hidden h-11 w-11 place-items-center rounded-md hover:bg-card sm:grid" aria-label={t("السلة", "Cart")}>
              <ShoppingCart className="h-5 w-5" />
              {cartCount > 0 && <span className="absolute -top-0.5 -end-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-bold text-gold-foreground">{cartCount}</span>}
            </Link>
            {isAdmin && <Link to="/admin" className="grid h-11 w-11 place-items-center rounded-md hover:bg-card" aria-label={t("لوحة الإدارة", "Admin dashboard")}><LayoutDashboard className="h-5 w-5 text-gold" /></Link>}
            <Link to={user ? "/orders" : "/auth"} className="hidden h-11 w-11 place-items-center rounded-md hover:bg-card sm:grid" aria-label={user ? t("طلباتي", "My orders") : t("حسابي", "Account")}><User className="h-5 w-5" /></Link>
          </div>
        </div>
        <div className="border-t border-border/40 lg:hidden">
          <div className="container-page flex items-center gap-1 overflow-x-auto py-2 no-scrollbar"><Navigation mobile /></div>
        </div>
      </header>
      <MobileBottomNav cartCount={cartCount} wishCount={wishCount} signedIn={!!user} />
    </>
  );
}

function Navigation({ mobile = false }: { mobile?: boolean }) {
  const { t } = useLang();
  const className = mobile
    ? "inline-flex min-h-10 items-center whitespace-nowrap rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
    : "rounded-md px-3 py-2 text-sm text-muted-foreground transition hover:bg-card/60 hover:text-foreground";
  const activeProps = {
    className: mobile
      ? "inline-flex min-h-10 items-center whitespace-nowrap rounded-md bg-card px-3 py-1.5 text-xs text-foreground"
      : "rounded-md bg-card px-3 py-2 text-sm text-foreground",
  };
  return (
    <>
      <Link to="/" activeOptions={{ exact: true }} className={className} activeProps={activeProps}>{t("الرئيسية", "Home")}</Link>
      {BRAND_LINKS.map((brand) => (
        <Link key={brand.slug} to="/brands/$brand" params={{ brand: brand.slug }} className={className} activeProps={activeProps}>{t(brand.ar, brand.en)}</Link>
      ))}
      <Link to="/products" className={className} activeProps={activeProps}>{t("كل المنتجات", "All Products")}</Link>
    </>
  );
}

type MobilePath = "/" | "/products" | "/wishlist" | "/cart" | "/orders" | "/auth";

function MobileBottomNav({ cartCount, wishCount, signedIn }: { cartCount: number; wishCount: number; signedIn: boolean }) {
  const { t } = useLang();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-border/70 bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg lg:hidden" aria-label={t("تنقل الهاتف", "Mobile navigation")}>
      <div className="grid grid-cols-5">
        <MobileNavItem to="/" icon={Home} label={t("الرئيسية", "Home")} exact />
        <MobileNavItem to="/products" icon={ShoppingBag} label={t("تسوّق", "Shop")} />
        <MobileNavItem to="/wishlist" icon={Heart} label={t("المفضلة", "Saved")} badge={wishCount} />
        <MobileNavItem to="/cart" icon={ShoppingCart} label={t("السلة", "Cart")} badge={cartCount} />
        <MobileNavItem to={signedIn ? "/orders" : "/auth"} icon={User} label={signedIn ? t("طلباتي", "Orders") : t("دخول", "Sign in")} />
      </div>
    </nav>
  );
}

function MobileNavItem({ to, icon: Icon, label, badge = 0, exact = false }: { to: MobilePath; icon: LucideIcon; label: string; badge?: number; exact?: boolean }) {
  return (
    <Link
      to={to}
      activeOptions={{ exact }}
      className="relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] text-muted-foreground transition active:bg-card"
      activeProps={{ className: "relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] text-gold transition active:bg-card" }}
    >
      <span className="relative grid h-7 w-9 place-items-center">
        <Icon className="h-5 w-5" />
        {badge > 0 && <span className="absolute -top-1 -end-1 grid h-4 min-w-4 place-items-center rounded-full bg-gold px-1 text-[9px] font-bold text-gold-foreground">{badge}</span>}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </Link>
  );
}
