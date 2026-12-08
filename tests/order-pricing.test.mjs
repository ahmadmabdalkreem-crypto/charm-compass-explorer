import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  calculateDeliveryFils,
  FREE_DELIVERY_THRESHOLD_FILS,
  STANDARD_DELIVERY_FILS,
} from "../src/lib/order-pricing.ts";

test("delivery is free at exactly 20 KWD", () => {
  assert.equal(FREE_DELIVERY_THRESHOLD_FILS, 20_000);
  assert.equal(calculateDeliveryFils(20_000), 0);
});

test("delivery costs 1 KWD below 20 KWD", () => {
  assert.equal(STANDARD_DELIVERY_FILS, 1_000);
  assert.equal(calculateDeliveryFils(19_999), 1_000);
  assert.equal(calculateDeliveryFils(5_000), 1_000);
});
