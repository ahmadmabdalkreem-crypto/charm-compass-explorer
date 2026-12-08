import { test } from "bun:test";
import assert from "node:assert/strict";
import { checkoutSchema } from "../src/lib/checkout-schema.ts";

const complete = {
  customer_name: "عميل اختبار",
  phone: "50000000",
  area: "السالمية",
  block: "1",
  street: "شارع 12",
  house: "25",
  payment_method: "knet",
};

test("the server accepts a complete order", () => {
  assert.equal(checkoutSchema.parse(complete).customer_name, "عميل اختبار");
});

test("the server rejects an order missing any required field", () => {
  for (const field of ["customer_name", "phone", "area", "block", "street", "house"]) {
    const missing = { ...complete };
    delete missing[field];
    assert.throws(() => checkoutSchema.parse(missing), new RegExp(field), field);
  }
});

test("the server rejects blank or whitespace-only required values", () => {
  for (const field of ["customer_name", "phone", "area", "block", "street", "house"]) {
    assert.throws(() => checkoutSchema.parse({ ...complete, [field]: "   " }), undefined, field);
  }
});

test("notes are optional on the server too", () => {
  assert.equal(checkoutSchema.parse(complete).notes, undefined);
  assert.equal(checkoutSchema.parse({ ...complete, notes: "الطابق الثاني" }).notes, "الطابق الثاني");
});
