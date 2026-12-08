import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  countsTowardSales,
  isAwaitingVerification,
  paymentMethodSchema,
  paymentStatusSchema,
} from "../src/lib/order-payment.ts";

test("submitted electronic orders await verification until payment is confirmed", () => {
  assert.equal(isAwaitingVerification({ payment_method: "knet", payment_status: "pending" }), true);
  assert.equal(isAwaitingVerification({ payment_method: "knet", payment_status: "paid" }), false);
  assert.equal(isAwaitingVerification({ payment_method: "knet", payment_status: "failed" }), false);
  assert.equal(isAwaitingVerification({ payment_method: "cod", payment_status: "pending" }), false);
});

test("checkout accepts both cash on delivery and KNET", () => {
  assert.equal(paymentMethodSchema.parse("cod"), "cod");
  assert.equal(paymentMethodSchema.parse("knet"), "knet");
  assert.throws(() => paymentMethodSchema.parse("card"));
});

test("admin payment confirmation accepts only supported payment states", () => {
  assert.equal(paymentStatusSchema.parse("pending"), "pending");
  assert.equal(paymentStatusSchema.parse("paid"), "paid");
  assert.equal(paymentStatusSchema.parse("failed"), "failed");
  assert.throws(() => paymentStatusSchema.parse("refunded"));
});

test("pending KNET orders are excluded from sales until admin confirms payment", () => {
  const pendingKnet = { status: "new", payment_method: "knet", payment_status: "pending" };
  const paidKnet = { ...pendingKnet, payment_status: "paid" };
  const cashOrder = { status: "new", payment_method: "cod", payment_status: "pending" };

  assert.equal(countsTowardSales(pendingKnet), false);
  assert.equal(countsTowardSales(paidKnet), true);
  assert.equal(countsTowardSales(cashOrder), true);
  assert.equal(countsTowardSales({ ...paidKnet, status: "cancelled" }), false);
});
