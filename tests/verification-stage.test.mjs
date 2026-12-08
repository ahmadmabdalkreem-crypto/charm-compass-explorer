import { test } from "bun:test";
import assert from "node:assert/strict";
import { verificationStage } from "../src/lib/order-payment.ts";

test("an unverified electronic payment is still awaiting verification", () => {
  assert.equal(verificationStage({ payment_method: "knet", payment_status: "pending" }), "awaiting");
});

test("a confirmed payment leaves the waiting page", () => {
  assert.equal(verificationStage({ payment_method: "knet", payment_status: "paid" }), "verified");
});

test("a rejected payment is shown as failed, never as waiting", () => {
  assert.equal(verificationStage({ payment_method: "knet", payment_status: "failed" }), "failed");
});

test("cash orders never sit on the waiting page", () => {
  assert.equal(verificationStage({ payment_method: "cod", payment_status: "pending" }), "cash");
  assert.equal(verificationStage({ payment_method: "cod", payment_status: "paid" }), "cash");
});
