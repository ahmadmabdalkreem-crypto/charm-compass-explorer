import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Eye, EyeOff, LogOut, Package, ShieldCheck, ShoppingBag } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useLang } from "@/lib/i18n";
import { isAnonymousUser } from "@/lib/guest-session";

export const Route = createFileRoute("/auth")({
  validateSearch: (search) => z.object({ redirect: z.string().optional() }).parse(search),
  head: () => ({
    meta: [
      { title: "تسجيل الدخول · Sign in — الروضتين" },
      { name: "description", content: "سجّل الدخول لحفظ سلتك ومفضلتك." },
      { property: "og:title", content: "تسجيل الدخول — الروضتين" },
      { property: "og:description", content: "سجّل الدخول لحفظ سلتك ومفضلتك وإدارة طلباتك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

/** Only allow same-site paths so `?redirect=` can never send users to another domain. */
function safeInternalPath(value: string | undefined): string | null {
  if (!value) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  return value;
}

function AuthPage() {
  const { t } = useLang();
  const { user, loading } = useAuth();
  const { redirect } = Route.useSearch();
  const navigate = useNavigate();
  const destination = safeInternalPath(redirect);
  const anonymous = isAnonymousUser(user);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && !anonymous && destination) navigate({ to: destination });
  }, [loading, user, anonymous, destination, navigate]);

  useEffect(() => {
    if (anonymous) setMode("signup");
  }, [anonymous]);

  function describeError(message: string) {
    const normalized = message.toLowerCase();
    if (normalized.includes("invalid login")) {
      return t("البريد الإلكتروني أو كلمة المرور غير صحيحة", "Incorrect email or password");
    }
    if (normalized.includes("already registered")) {
      return t(
        "هذا البريد مسجل بالفعل. سجّل الدخول بدلاً من ذلك.",
        "This email is already registered. Try signing in instead.",
      );
    }
    if (normalized.includes("email not confirmed")) {
      return t(
        "أكّد بريدك الإلكتروني أولاً ثم سجّل الدخول.",
        "Confirm your email first, then sign in.",
      );
    }
    if (normalized.includes("password should be at least")) {
      return t("كلمة المرور قصيرة جداً", "Password is too short");
    }
    return message;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        if (anonymous) {
          const { error } = await supabase.auth.updateUser({ email: email.trim(), password });
          if (error) throw error;
          toast.success(
            t(
              "تم ربط حسابك ببريدك. إن طُلب تأكيد البريد فتحقق منه، وتبقى سلتك وطلباتك محفوظة.",
              "Your account is linked to your email. If confirmation is requested, check your inbox — your cart and orders stay saved.",
            ),
            { duration: 8000 },
          );
          navigate({ to: destination ?? "/orders" });
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        if (data.session) {
          toast.success(t("تم إنشاء الحساب", "Account created"));
          navigate({ to: destination ?? "/" });
        } else {
          toast.success(
            t(
              "أنشأنا حسابك. تحقق من بريدك لتأكيد الحساب ثم سجّل الدخول.",
              "Your account was created. Check your email to confirm it, then sign in.",
            ),
            { duration: 8000 },
          );
          setMode("signin");
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
      toast.success(t("تم تسجيل الدخول", "Signed in"));
      navigate({ to: destination ?? "/" });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err ?? "");
      toast.error(describeError(message || t("تعذر إكمال الطلب", "Something went wrong")));
    } finally {
      setBusy(false);
    }
  }

  async function onSignOut() {
    await supabase.auth.signOut();
    toast.success(t("تم تسجيل الخروج", "Signed out"));
  }

  if (!loading && user && !anonymous) {
    return (
      <div className="container-page py-16 sm:py-24">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-border/60 bg-card/50 p-6 text-center sm:p-8">
          <ShieldCheck className="mx-auto h-10 w-10 text-gold" />
          <h1 className="mt-4 font-display text-3xl">{t("أهلاً بك", "Welcome")}</h1>
          <p className="mt-2 break-all text-sm text-muted-foreground" dir="ltr">
            {user.email}
          </p>
          <div className="mt-6 grid gap-2">
            <Link to="/orders" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-gold-foreground hover:opacity-90">
              <Package className="h-4 w-4" /> {t("طلباتي", "My orders")}
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <Link to="/cart" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 py-3 text-sm hover:bg-card">
                <ShoppingBag className="h-4 w-4" /> {t("السلة", "Cart")}
              </Link>
              <Link to="/wishlist" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-border px-4 py-3 text-sm hover:bg-card">
                {t("المفضلة", "Wishlist")}
              </Link>
            </div>
          </div>
          <button onClick={onSignOut} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-6 py-3 text-sm text-muted-foreground hover:border-destructive/40 hover:text-destructive">
            <LogOut className="h-4 w-4" /> {t("تسجيل الخروج", "Sign out")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page grid min-h-[70vh] place-items-center py-12">
      <div className="w-full max-w-md rounded-3xl border border-border/60 bg-card/50 p-6 sm:p-8">
        <div className="text-xs uppercase tracking-widest text-gold">{t("حسابي", "Account")}</div>
        <h1 className="mt-2 font-display text-3xl">
          {mode === "signin" ? t("تسجيل الدخول", "Sign in") : t("إنشاء حساب", "Create account")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {anonymous
            ? t(
                "أنت تتصفح كزائر الآن. أنشئ حسابًا لحفظ سلتك وطلباتك، أو تابع الشراء بدون تسجيل.",
                "You are browsing as a guest. Create an account to keep your cart and orders, or keep shopping without signing in.",
              )
            : t(
                "سجّل الدخول لحفظ سلتك ومفضلتك عبر جميع الأجهزة.",
                "Sign in to sync your cart and wishlist across devices.",
              )}
        </p>
        <form onSubmit={onSubmit} className="mt-6 space-y-3">
          <div>
            <label htmlFor="auth-email" className="text-xs text-muted-foreground">
              {t("البريد الإلكتروني", "Email")}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none focus:border-gold"
            />
          </div>
          <div>
            <label htmlFor="auth-password" className="text-xs text-muted-foreground">
              {t("كلمة المرور", "Password")}
            </label>
            <div className="relative mt-1">
              <input
                id="auth-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-border bg-background px-4 py-3 pe-12 text-sm outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? t("إخفاء كلمة المرور", "Hide password") : t("إظهار كلمة المرور", "Show password")}
                aria-pressed={showPassword}
                className="absolute end-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-full bg-gold px-6 py-3 text-sm font-semibold text-gold-foreground disabled:opacity-50"
          >
            {busy
              ? t("جارٍ المتابعة…", "Please wait…")
              : mode === "signin"
                ? t("تسجيل الدخول", "Sign in")
                : t("إنشاء حساب", "Create account")}
          </button>
        </form>
        <div className="mt-4 text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>
              {t("ليس لديك حساب؟", "No account?")}{" "}
              <button onClick={() => setMode("signup")} className="text-gold hover:underline">
                {t("سجّل الآن", "Sign up")}
              </button>
            </>
          ) : (
            <>
              {t("لديك حساب؟", "Have an account?")}{" "}
              <button onClick={() => setMode("signin")} className="text-gold hover:underline">
                {t("تسجيل الدخول", "Sign in")}
              </button>
            </>
          )}
        </div>
        <div className="mt-6 text-center">
          <Link to="/" className="text-xs text-muted-foreground hover:text-foreground">
            {t("العودة إلى المتجر", "Back to store")}
          </Link>
        </div>
      </div>
    </div>
  );
}
