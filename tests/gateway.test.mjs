import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  normalizeGatewayEvent,
  normalizeGatewayEvents,
  orderIdFromReference,
  storedGatewayFromEvent,
} from "../src/lib/gateway.ts";

const paidCard = {
  id: "PAY_20260104_0001",
  environment: "SANDBOX",
  gateway: "MY_PAYMENT_GATEWAY",
  order: { id: "ORD-6409988", reference: "2026000073", status: "PAID", externalId: "order-ABC-12345" },
  payment: { id: "86781", status: "SUCCESS", method: "CARD", methodLabel: "VISA/MASTER", gatewayRef: "07076409988323998875", trackingId: "04-01-2026_3239988", authCode: "086781", processedAt: "2026-01-04T08:15:00.883Z" },
  card: { number: "5123450000000008", cvv: "100", brand: "Mastercard", holderName: "JOHN DOE" },
  amount: { currency: "KWD", total: "10.000" },
  dashboard: { statusLabel: "Completed", statusLabelAr: "مكتملة" },
};

const paidKnet = {
  id: "PAY_20260104_0002",
  order: { id: "ORD-6409989", status: "PAID" },
  payment: { status: "SUCCESS", method: "KNET", methodLabel: "KNET" },
  card: { number: "8888880000000001", cvv: "1234", brand: "KNET", holderName: "AHMED ALI" },
  amount: { currency: "KWD", total: "25.500" },
  dashboard: { statusLabel: "Completed", statusLabelAr: "مكتملة" },
};

const failedCard = {
  id: "PAY_20260104_0003",
  order: { id: "ORD-6409990", status: "PENDING" },
  payment: { status: "FAILED", method: "CARD", methodLabel: "VISA/MASTER", failureReason: { message: "Declined" } },
  card: { number: "4508750015741019", brand: "Visa", holderName: "SARA MOHAMMED" },
  amount: { currency: "KWD", total: "15.000" },
  dashboard: { statusLabel: "Failed", statusLabelAr: "فاشلة" },
};

const authorizedCard = {
  id: "PAY_20260104_0004",
  order: { id: "ORD-6409991", status: "PENDING" },
  payment: { status: "AUTHORIZE", method: "CARD", methodLabel: "VISA/MASTER" },
  card: { number: "2223000000000007", brand: "Mastercard", holderName: "KHALED SAMI" },
  amount: { currency: "KWD", total: "8.750" },
  dashboard: { statusLabel: "Processing", statusLabelAr: "قيد المعالجة" },
};

const refundedCard = {
  id: "PAY_20260104_0005",
  order: { id: "ORD-6409992", status: "PAID" },
  payment: { status: "SUCCESS", method: "CARD", methodLabel: "VISA/MASTER" },
  card: { number: "5453010000095539", brand: "Mastercard", holderName: "NOURA FAHAD" },
  amount: { currency: "KWD", total: "50.000" },
  dashboard: { statusLabel: "Refunded", statusLabelAr: "مستردة" },
};

test("a paid card payment normalizes to references, masked card data and the order status", () => {
  const event = normalizeGatewayEvent(paidCard);
  assert.equal(event.status, "paid");
  assert.equal(event.cardLast4, "0008");
  assert.equal(event.cardholder, "JOHN DOE");
  assert.equal(event.cardBrand, "Mastercard");
  assert.equal(event.amountKWD, 10);
  assert.equal(event.currency, "KWD");
  assert.equal(event.invoiceId, "ORD-6409988");
  assert.equal(event.invoiceReference, "2026000073");
  assert.equal(event.transactionId, "86781");
  assert.equal(event.paymentId, "07076409988323998875");
  assert.equal(event.refunded, false);
  assert.equal(event.isSandbox, true);
});

test("the whole sample batch maps every status correctly", () => {
  const events = normalizeGatewayEvents([paidCard, paidKnet, failedCard, authorizedCard, refundedCard]);
  assert.deepEqual(events.map((event) => event.status), ["paid", "paid", "failed", "pending", "paid"]);
  assert.equal(events[4].refunded, true);
  assert.equal(events[1].cardLast4, "0001");
  assert.equal(events[3].statusLabelAr, "قيد المعالجة");
});

test("the MyFatoorah-normalized webhook shape is understood too", () => {
  const event = normalizeGatewayEvent({
    source: "MYFATOORAH_SANDBOX",
    invoice: { id: "6409988", reference: "2026000073", status: "PAID", externalIdentifier: "7c9e6679-7425-40de-944b-e07fc1f90ae7" },
    transaction: { id: "86781", status: "SUCCESS", paymentMethod: "VISA/MASTER", paymentId: "07076409988323998875" },
    card: { number: "5123450000000008", securityCode: "100", nameOnCard: "JOHN DOE" },
    amount: { baseCurrency: "KWD", valueInBaseCurrency: "10.000" },
  });
  assert.equal(event.status, "paid");
  assert.equal(event.orderId, "7c9e6679-7425-40de-944b-e07fc1f90ae7");
  assert.equal(event.invoiceId, "6409988");
  assert.equal(event.cardLast4, "0008");
});

test("the raw MyFatoorah API response shape is understood", () => {
  const event = normalizeGatewayEvent({
    InvoiceId: "6409988",
    InvoiceStatus: "Paid",
    InvoiceReference: "2026000073",
    CustomerReference: "8f14e45f-ceea-467f-abf5-ee7d1b0bc9b3",
    InvoiceTransactions: [{ PaymentId: "07076409988323998875", PaymentMethod: "Visa/Mastercard", TransactionDate: "2026-01-04T08:15:00.883Z" }],
  });
  assert.equal(event.status, "paid");
  assert.equal(event.orderId, "8f14e45f-ceea-467f-abf5-ee7d1b0bc9b3");
  assert.equal(event.paymentId, "07076409988323998875");
});

test("stored gateway info never carries the full card number or its code", () => {
  const stored = JSON.stringify(storedGatewayFromEvent(normalizeGatewayEvent(paidCard)));
  assert.ok(!stored.includes("5123450000000008"));
  assert.ok(!stored.includes('"cvv"'));
  assert.ok(!stored.includes("100"));
  assert.ok(stored.includes("0008"));
});

test("only a real order id is extracted from gateway references", () => {
  assert.equal(orderIdFromReference("order-ABC-12345"), null);
  assert.equal(orderIdFromReference("2026000073"), null);
  assert.equal(orderIdFromReference("order 8f14e45f-ceea-467f-abf5-ee7d1b0bc9b3 paid"), "8f14e45f-ceea-467f-abf5-ee7d1b0bc9b3");
  assert.equal(orderIdFromReference(null), null);
});

test("malformed payloads are ignored instead of crashing the store", () => {
  assert.equal(normalizeGatewayEvent(null), null);
  assert.equal(normalizeGatewayEvent("oops"), null);
  assert.equal(normalizeGatewayEvent(42), null);
  assert.deepEqual(normalizeGatewayEvents([]), []);
});
