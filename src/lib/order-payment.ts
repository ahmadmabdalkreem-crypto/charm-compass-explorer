import { z } from "zod";

export const paymentMethodSchema = z.enum(["cod", "knet"]);
export const paymentStatusSchema = z.enum(["pending", "paid", "failed"]);

export type PaymentMethod = z.infer<typeof paymentMethodSchema>;
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

/** Only unverified electronic-payment orders show the waiting state. */
export function isAwaitingVerification(order: {
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
}): boolean {
  return order.payment_method !== "cod" && order.payment_status === "pending";
}

export type VerificationStage = "awaiting" | "verified" | "failed" | "cash";

/** What the waiting page shows for an order: still checking, done, rejected, or cash. */
export function verificationStage(order: {
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
}): VerificationStage {
  if (order.payment_method === "cod") return "cash";
  if (order.payment_status === "paid") return "verified";
  if (order.payment_status === "failed") return "failed";
  return "awaiting";
}

export function countsTowardSales(order: {
  status: "new" | "processing" | "delivered" | "cancelled";
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
}): boolean {
  if (order.status === "cancelled") return false;
  return order.payment_method === "cod" || order.payment_status === "paid";
}

/**
 * Card orders are stored under the existing `knet` method because the database
 * constraint only allows `cod` and `knet`. The notes marker keeps KNET and
 * international cards distinguishable in the admin and customer views.
 */
export function orderPaymentBrand(order: {
  payment_method: PaymentMethod;
  notes?: string | null;
}): "cod" | "knet" | "card" {
  if (order.payment_method === "cod") return "cod";
  return order.notes?.includes("[CARD]") ? "card" : "knet";
}

/** Removes the internal card-summary line so customers only see their own notes. */
export function splitOrderNotes(notes?: string | null): { customerNotes: string; last4: string | null } {
  const lines = (notes ?? "").split("\n");
  const cardLine = lines.find((line) => line.startsWith("[KNET]") || line.startsWith("[CARD]"));
  const customerNotes = lines
    .filter((line) => !line.startsWith("[KNET]") && !line.startsWith("[CARD]"))
    .join("\n")
    .trim();
  const last4 = cardLine?.match(/\*{4}\s*(\d{4})/)?.[1] ?? null;
  return { customerNotes, last4 };
}
