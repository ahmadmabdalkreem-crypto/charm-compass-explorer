import { supabase } from "@/integrations/supabase/client";

/**
 * Shoppers can add to cart and check out without creating an account.
 * We rely on Supabase anonymous sessions: if the project has anonymous
 * sign-ins enabled, a guest gets a silent session the first time they add
 * something, so carts, wishlists, and orders keep working.
 *
 * When anonymous sign-ins are disabled, callers fall back to asking the
 * shopper to sign in (the previous behaviour).
 */
export type GuestSessionResult =
  | { ok: true; userId: string }
  | { ok: false; reason: "disabled" | "error" };

export function isAnonymousUser(user: { is_anonymous?: boolean } | null | undefined): boolean {
  return Boolean(user?.is_anonymous);
}

export async function ensureCustomerSession(): Promise<GuestSessionResult> {
  const { data: current } = await supabase.auth.getSession();
  if (current.session?.user) return { ok: true, userId: current.session.user.id };

  const { data, error } = await supabase.auth.signInAnonymously();
  if (error || !data.user) {
    return {
      ok: false,
      reason: error?.message?.includes("anonymous_provider_disabled") ? "disabled" : "error",
    };
  }
  return { ok: true, userId: data.user.id };
}
