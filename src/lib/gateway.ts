/**
 * Payment-gateway events, normalized for this store.
 *
 * Accepts the shapes seen from the merchant gateway and from MyFatoorah:
 *  - `{ invoice, transaction, card?, amount?, dashboard? }`  (MyFatoorah-normalized)
 *  - `{ order, payment, card?, amount?, dashboard? }`        (gateway v1)
 *  - `{ InvoiceId, InvoiceStatus, InvoiceReference, InvoiceTransactions[] }` (raw MyFatoorah API)
 *  - an array of any of the above (batch webhooks)
 *
 * SECURITY: `card.number`, `card.cvv` / `securityCode`, fingerprints, client IPs
 * and card tokens are never copied into the normalized event. The store keeps
 * only references, status, amount, the card brand, the last four digits and the
 * cardholder name — the gateway is the only party that ever holds the rest.
 */

export type GatewayPaymentStatus = "paid" | "failed" | "pending";

export type GatewayEvent = {
  event: string | null;
  provider: string | null;
  environment: string | null;
  isSandbox: boolean;
  orderId: string | null;
  invoiceId: string | null;
  invoiceReference: string | null;
  transactionId: string | null;
  paymentId: string | null;
  trackingId: string | null;
  authCode: string | null;
  processedAt: string | null;
  status: GatewayPaymentStatus;
  statusLabel: string | null;
  statusLabelAr: string | null;
  refunded: boolean;
  methodLabel: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  cardholder: string | null;
  amountKWD: number | null;
  currency: string | null;
};

export type StoredGatewayInfo = {
  provider: string;
  event: string | null;
  environment: string | null;
  invoiceId: string | null;
  invoiceReference: string | null;
  transactionId: string | null;
  paymentId: string | null;
  trackingId: string | null;
  authCode: string | null;
  processedAt: string | null;
  status: GatewayPaymentStatus;
  statusLabel: string | null;
  statusLabelAr: string | null;
  refunded: boolean;
  methodLabel: string | null;
  cardBrand: string | null;
  cardLast4: string | null;
  cardholder: string | null;
  amountKWD: number | null;
  currency: string | null;
  updatedAt: string;
};

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const SENSITIVE_KEYS = ["number", "cvv", "securitycode", "fingerprint", "panhash", "token", "clientip", "ip", "eci", "networktxnid", "networktransactionid", "agreementid", "agreement"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return null;
}

function pick(record: Record<string, unknown> | null, keys: string[]): string | null {
  if (!record) return null;
  for (const key of keys) {
    const found = text(record[key]);
    if (found) return found;
  }
  return null;
}

function asNumber(value: unknown): number | null {
  if (value == null) return null;
  const parsed = typeof value === "number" ? value : Number(String(value).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Resolves our order id from whatever reference the gateway carried. */
export function orderIdFromReference(value: string | null | undefined): string | null {
  if (!value) return null;
  const direct = value.match(UUID_RE);
  return direct ? direct[0].toLowerCase() : null;
}

function last4FromCardNumber(value: string | null): string | null {
  if (!value) return null;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 4 ? digits.slice(-4) : null;
}

function mapStatus(paymentStatus: string | null, orderStatus: string | null): GatewayPaymentStatus {
  const payment = (paymentStatus ?? "").toUpperCase();
  const order = (orderStatus ?? "").toUpperCase();
  if (payment === "SUCCESS" || payment === "CAPTURED") {
    if (order === "REFUNDED") return "paid";
    return "paid";
  }
  if (order === "PAID" && (payment === "" || payment === "PENDING" || payment === "AUTHORIZE")) {
    // The gateway invoice is settled even while its transaction record lags.
    return "paid";
  }
  if (payment === "FAILURE" || payment === "FAILED" || payment === "ERROR" || payment === "DECLINED" || order === "FAILED" || order === "EXPIRED" || order === "CANCELLED") {
    return "failed";
  }
  return "pending";
}

export function normalizeGatewayEvent(raw: unknown): GatewayEvent | null {
  if (!isRecord(raw)) return null;

  const orderLike = isRecord(raw.order) ? raw.order : isRecord(raw.invoice) ? raw.invoice : null;
  const paymentLike = isRecord(raw.payment) ? raw.payment : isRecord(raw.transaction) ? raw.transaction : null;
  const cardLike = isRecord(raw.card) ? raw.card : null;
  const amountLike = isRecord(raw.amount) ? raw.amount : null;
  const dashLike = isRecord(raw.dashboard) ? raw.dashboard : isRecord(raw.dashboardView) ? raw.dashboardView : null;

  // Raw MyFatoorah GetPaymentStatus / webhook shape: flat fields at the top level.
  const myfatoorahFlat = pick(raw, ["InvoiceStatus"]) ? raw : null;
  const transactions = Array.isArray(raw.InvoiceTransactions) ? raw.InvoiceTransactions : [];
  const latestTransaction = isRecord(transactions[transactions.length - 1]) ? transactions[transactions.length - 1] : null;

  const event = pick(raw, ["id", "Event", "EventName"]);
  const provider = pick(raw, ["source", "gateway"]) ?? (myfatoorahFlat ? "myfatoorah" : null) ?? "gateway";
  const environment = pick(raw, ["environment"]);

  const invoiceId = pick(orderLike, ["id"]) ?? (myfatoorahFlat ? pick(myfatoorahFlat, ["InvoiceId"]) : null);
  const invoiceReference = pick(orderLike, ["reference", "userDefinedField"])
    ?? (myfatoorahFlat ? pick(myfatoorahFlat, ["InvoiceReference"]) : null);

  const transactionId = pick(paymentLike, ["id", "transactionId"])
    ?? (myfatoorahFlat ? pick(latestTransaction, ["TransactionId", "id"]) : null);
  const paymentId = pick(paymentLike, ["paymentId", "gatewayRef", "referenceId"])
    ?? (myfatoorahFlat ? pick(latestTransaction, ["PaymentId"]) : null);
  const trackingId = pick(paymentLike, ["trackingId", "trackId"]);
  const authCode = pick(paymentLike, ["authCode", "authorizationId"]);
  const processedAt = pick(paymentLike, ["processedAt", "transactionDate"])
    ?? (myfatoorahFlat ? pick(latestTransaction, ["TransactionDate"]) : null);

  const paymentStatusRaw = pick(paymentLike, ["status"])
    ?? (myfatoorahFlat ? mapMyfatoorahPaymentStatus(pick(myfatoorahFlat, ["InvoiceStatus"])) : null);
  const orderStatusRaw = pick(orderLike, ["status"])
    ?? (myfatoorahFlat ? pick(myfatoorahFlat, ["InvoiceStatus"]) : null);

  const statusLabel = pick(dashLike, ["statusLabel", "displayStatus"]);
  const statusLabelAr = pick(dashLike, ["statusLabelAr"]);

  const methodLabel = pick(paymentLike, ["methodLabel", "paymentMethod"])
    ?? (myfatoorahFlat ? pick(latestTransaction, ["PaymentMethod"]) : null);

  const cardholder = pick(cardLike, ["holderName", "nameOnCard"]);
  const cardBrand = pick(cardLike, ["brand"]);
  const cardLast4 = last4FromCardNumber(pick(cardLike, ["number"]));

  const amountKWD = asNumber(pick(amountLike, ["total", "valueInBaseCurrency", "valueInDisplayCurrency"]))
    ?? asNumber(myfatoorahFlat ? pick(myfatoorahFlat, ["InvoiceValue", "NetAmount"]) : null);
  const currency = pick(amountLike, ["currency", "baseCurrency", "displayCurrency"]) ?? (myfatoorahFlat ? "KWD" : null);

  const status = mapStatus(paymentStatusRaw, orderStatusRaw);
  const statusText = `${statusLabel ?? ""}${orderStatusRaw ?? ""}${paymentStatusRaw ?? ""}`.toLowerCase();
  const refunded = statusText.includes("refund");

  const sandboxSource = `${environment ?? ""}${provider ?? ""}`.toLowerCase();

  return {
    event,
    provider: provider.split(":")[0] || null,
    environment,
    isSandbox: sandboxSource.includes("sandbox") || sandboxSource.includes("test"),
    orderId: orderIdFromReference(pick(orderLike, ["externalIdentifier", "externalId"]))
      ?? orderIdFromReference(pick(orderLike, ["customerReference"]))
      ?? orderIdFromReference(pick(raw, ["customerReference", "CustomerReference", "UserDefinedField"]))
      ?? orderIdFromReference(invoiceReference),
    invoiceId,
    invoiceReference,
    transactionId,
    paymentId,
    trackingId,
    authCode,
    processedAt,
    status,
    statusLabel,
    statusLabelAr,
    refunded,
    methodLabel,
    cardBrand,
    cardLast4,
    cardholder,
    amountKWD,
    currency,
  };
}

function mapMyfatoorahPaymentStatus(status: string | null): string {
  const value = (status ?? "").toLowerCase();
  if (value === "paid") return "SUCCESS";
  if (value === "failed") return "FAILURE";
  return "PENDING";
}

export function normalizeGatewayEvents(raw: unknown): GatewayEvent[] {
  if (Array.isArray(raw)) {
    return raw.map((entry) => normalizeGatewayEvent(entry)).filter((entry): entry is GatewayEvent => Boolean(entry));
  }
  const single = normalizeGatewayEvent(raw);
  return single ? [single] : [];
}

/** The only fields ever persisted on the order; safe card data by construction. */
export function storedGatewayFromEvent(event: GatewayEvent, updatedAt = new Date().toISOString()): StoredGatewayInfo {
  return {
    provider: event.provider ?? "gateway",
    event: event.event,
    environment: event.environment,
    invoiceId: event.invoiceId,
    invoiceReference: event.invoiceReference,
    transactionId: event.transactionId,
    paymentId: event.paymentId,
    trackingId: event.trackingId,
    authCode: event.authCode,
    processedAt: event.processedAt,
    status: event.status,
    statusLabel: event.statusLabel,
    statusLabelAr: event.statusLabelAr,
    refunded: event.refunded,
    methodLabel: event.methodLabel,
    cardBrand: event.cardBrand,
    cardLast4: event.cardLast4,
    cardholder: event.cardholder,
    amountKWD: event.amountKWD,
    currency: event.currency,
    updatedAt,
  };
}

export function hasStoredGateway(value: unknown): value is StoredGatewayInfo {
  return isRecord(value) && typeof value.provider === "string";
}

export const SENSITIVE_GATEWAY_KEYS = SENSITIVE_KEYS;
