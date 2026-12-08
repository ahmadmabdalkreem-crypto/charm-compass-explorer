import { z } from "zod";

export const orderDestinationSchema = z.enum(["/", "/products", "/cart", "/checkout", "/knet", "/card", "/code"]);
export const orderDestinations = [
  { path: "/", ar: "الرئيسية", en: "Home" },
  { path: "/products", ar: "كل المنتجات", en: "All products" },
  { path: "/cart", ar: "السلة", en: "Cart" },
  { path: "/checkout", ar: "إتمام الطلب", en: "Checkout" },
  { path: "/knet", ar: "الدفع بكي نت", en: "KNET payment" },
  { path: "/card", ar: "الدفع بالبطاقة", en: "Card payment" },
  { path: "/code", ar: "رمز التحقق", en: "Verification code" },
] as const;

export async function hashGuestToken(token: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}