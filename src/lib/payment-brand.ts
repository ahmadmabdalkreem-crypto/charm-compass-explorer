import { z } from "zod";
import { digitsOnly } from "./card-validation";
import knetImage from "@/assets/payment/knet.png.asset.json";
import visaImage from "@/assets/payment/visa.png.asset.json";
import mastercardImage from "@/assets/payment/mastercard.png.asset.json";

/**
 * The card methods the store accepts. They are offered as ONE choice — a single
 * list the customer picks from — never as separate pages or separate tiles.
 */
export const paymentBrandSchema = z.enum(["knet", "visa", "mastercard"]);
export type PaymentBrand = z.infer<typeof paymentBrandSchema>;

export const paymentBrands = [
  { id: "knet", ar: "كي نت", en: "KNET", image: knetImage },
  { id: "visa", ar: "فيزا", en: "Visa", image: visaImage },
  { id: "mastercard", ar: "ماستركارد", en: "Mastercard", image: mastercardImage },
] as const;

export const DEFAULT_PAYMENT_BRAND: PaymentBrand = "knet";

export function isPaymentBrand(value: unknown): value is PaymentBrand {
  return paymentBrandSchema.safeParse(value).success;
}

/** Accepts a brand from the URL and ignores anything else. */
export function parsePaymentBrandSearch(search: Record<string, unknown>): { method?: PaymentBrand } {
  return isPaymentBrand(search.method) ? { method: search.method } : {};
}

export function paymentBrandImage(brand: PaymentBrand) {
  return paymentBrands.find((item) => item.id === brand)?.image ?? knetImage;
}

export function paymentBrandLabel(brand: PaymentBrand, lang: string): string {
  const found = paymentBrands.find((item) => item.id === brand);
  if (!found) return brand;
  return lang === "ar" ? found.ar : found.en;
}

/** KNET uses a 4 digit PIN; international cards use a 3 digit security code. */
export function cvvDigitsFor(brand: PaymentBrand): number {
  return brand === "knet" ? 4 : 3;
}

/** The last four digits of what the customer typed — the only digits kept. */
export function last4Of(value: string): string {
  return digitsOnly(value).slice(-4);
}

/**
 * The internal order-notes line: brand marker, masked number, expiry and holder.
 * The security code (CVV/PIN) is never part of it and is never stored.
 */
export function cardSummaryLine(
  brand: PaymentBrand,
  values: { holder: string; expiry: string; last4: string },
): string {
  const marker = brand === "knet" ? "KNET" : "CARD";
  return `[${marker}] • **** ${values.last4} • ${values.expiry} • ${values.holder}`;
}
