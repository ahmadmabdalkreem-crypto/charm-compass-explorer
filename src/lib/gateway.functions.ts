import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { safeActionError } from "@/lib/safe-error";
import { hashGuestToken } from "@/lib/order-routing";
import { hasStoredGateway, normalizeGatewayEvent, storedGatewayFromEvent, type StoredGatewayInfo } from "@/lib/gateway";

type OrderRow = {
  id: string;
  total_fils: number;
  customer_name: string;
  phone: string;
  payment_status: string;
  gateway: unknown;
};

function myfatoorahBaseUrl(): string {
  return (process.env["MYFATOORAH_BASE_URL"] ?? "https://apitest.myfatoorah.com").replace(/\/+$/, "");
}

export function gatewayConfigured(): boolean {
  return Boolean(process.env["MYFATOORAH_API_KEY"]);
}

export function gatewayEnvironment(): "test" | "live" {
  return /apitest|sandbox|test/i.test(myfatoorahBaseUrl()) ? "test" : "live";
}

async function callMyfatoorah(path: string, body: unknown): Promise<Record<string, unknown>> {
  const apiKey = process.env["MYFATOORAH_API_KEY"];
  if (!apiKey) throw new Error("The payment gateway is not configured yet.");
  let response: Response;
  try {
    response = await fetch(`${myfatoorahBaseUrl()}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Could not reach the payment gateway. Please try again.");
  }
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok || !payload) {
    throw new Error("The payment gateway rejected the request. Please try again.");
  }
  if (payload.IsSuccess === false) {
    const message = typeof payload.Error === "object" && payload.Error
      ? String((payload.Error as Record<string, unknown>).Message ?? "")
      : "";
    throw new Error(message || "The payment gateway rejected the request. Please try again.");
  }
  return payload;
}

function originFromRequest(): string {
  const request = getRequest();
  try {
    return request ? new URL(request.url).origin : "";
  } catch {
    return "";
  }
}

async function mergeGateway(orderId: string, patch: Partial<StoredGatewayInfo>): Promise<void> {
  const client = supabaseAdmin as any;
  const { data: current } = await client
    .from("orders")
    .select("gateway")
    .eq("id", orderId)
    .maybeSingle();
  const existing = hasStoredGateway(current?.gateway) ? current.gateway : {};
  const next = { ...existing, ...patch } as StoredGatewayInfo;
  const { error } = await client
    .from("orders")
    .update({ gateway: next, updated_at: new Date().toISOString() })
    .eq("id", orderId);
  if (error) throw safeActionError(error, "Unable to record the payment attempt.");
}

const startInput = z.object({ id: z.string().uuid(), token: z.string().length(72).optional() });

async function startPayment(data: { id: string; token?: string }): Promise<
  { configured: false } | { configured: true; url: string | null; alreadyPaid: boolean }
> {
  if (!gatewayConfigured()) return { configured: false };

  const client = supabaseAdmin as any;
  let query = client
    .from("orders")
    .select("id, total_fils, customer_name, phone, payment_status, gateway")
    .eq("id", data.id);
  if (data.token) {
    query = query.eq("guest_token_hash", await hashGuestToken(data.token));
  }
  const { data: order, error } = await query.maybeSingle();
  if (error) throw safeActionError(error, "Unable to start the payment. Please try again.");
  const row = order as OrderRow | null;
  if (!row) throw new Error("Order not found.");
  if (row.payment_status === "paid") return { configured: true, url: null, alreadyPaid: true };

  const origin = originFromRequest();
  const payload = await callMyfatoorah("/v2/SendPayment", {
    CustomerName: row.customer_name || "Customer",
    MobileCountryCode: "965",
    CustomerMobile: row.phone.replace(/\D/g, "").slice(-8) || "00000000",
    NotificationOption: "LNK",
    DisplayCurrencyIso: "KWD",
    InvoiceValue: row.total_fils / 1000,
    CallBackUrl: `${origin}/gateway-callback?id=${row.id}`,
    ErrorUrl: `${origin}/gateway-callback?id=${row.id}&error=1`,
    Language: "ar",
    CustomerReference: row.id,
  });

  const invoiceId = payload.InvoiceId != null ? String(payload.InvoiceId) : null;
  const invoiceUrl = typeof payload.InvoiceURL === "string" ? payload.InvoiceURL : null;
  await mergeGateway(row.id, {
    provider: "myfatoorah",
    environment: gatewayEnvironment(),
    invoiceId,
    invoiceReference: invoiceId,
    status: "pending",
    updatedAt: new Date().toISOString(),
  });

  return { configured: true, url: invoiceUrl, alreadyPaid: false };
}

export const startGatewayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => startInput.parse(input))
  .handler(async ({ data }) => startPayment(data));

export const startGuestGatewayPayment = createServerFn({ method: "POST" })
  .inputValidator((input) => startInput.parse(input))
  .handler(async ({ data }) => startPayment(data));

const settleInput = z.object({
  id: z.string().uuid(),
  token: z.string().length(72).optional(),
  paymentId: z.string().optional(),
});

async function settlePayment(data: { id: string; token?: string; paymentId?: string }): Promise<{
  status: "paid" | "failed" | "pending";
  alreadyPaid: boolean;
}> {
  const client = supabaseAdmin as any;
  let query = client
    .from("orders")
    .select("id, payment_status, gateway")
    .eq("id", data.id);
  if (data.token) {
    query = query.eq("guest_token_hash", await hashGuestToken(data.token));
  }
  const { data: order, error } = await query.maybeSingle();
  if (error) throw safeActionError(error, "Unable to verify the payment. Please try again.");
  const row = order as (Pick<OrderRow, "id" | "payment_status" | "gateway">) | null;
  if (!row) throw new Error("Order not found.");
  if (row.payment_status === "paid") return { status: "paid", alreadyPaid: true };

  const stored = hasStoredGateway(row.gateway) ? row.gateway : null;
  if (!data.paymentId || !gatewayConfigured()) {
    const status = row.payment_status === "failed" ? "failed" : row.payment_status === "paid" ? "paid" : "pending";
    return { status, alreadyPaid: false };
  }

  const payload = await callMyfatoorah("/v2/GetPaymentStatus", { Key: data.paymentId, KeyType: "PaymentId" });
  const detail = isPlainObject(payload.Data) ? payload.Data : payload;
  const event = normalizeGatewayEvent(detail);
  if (!event) throw new Error("Could not read the payment result. Please contact support.");
  if (event.orderId && event.orderId !== row.id) throw new Error("This payment belongs to a different order.");

  await mergeGateway(row.id, storedGatewayFromEvent(event, new Date().toISOString()));
  if (event.status !== "pending") {
    const { error: updateError } = await (supabaseAdmin as any)
      .from("orders")
      .update({ payment_status: event.status, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (updateError) throw safeActionError(updateError, "Unable to record the payment result.");
  }
  return { status: event.status, alreadyPaid: false };
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export const settleGatewayPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => settleInput.parse(input))
  .handler(async ({ data }) => settlePayment(data));

export const settleGuestGatewayPayment = createServerFn({ method: "POST" })
  .inputValidator((input) => settleInput.parse(input))
  .handler(async ({ data }) => settlePayment(data));
