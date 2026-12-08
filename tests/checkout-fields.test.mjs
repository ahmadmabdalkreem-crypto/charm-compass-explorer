import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  CHECKOUT_REQUIRED_FIELDS,
  validateCheckoutFields,
} from "../src/lib/checkout-fields.ts";

const ar = (value) => value;

const complete = {
  name: "عميل اختبار",
  phone: "50000000",
  area: "السالمية",
  block: "1",
  street: "شارع 12",
  house: "25",
};

test("a complete set of delivery details passes with no errors", () => {
  assert.deepEqual(validateCheckoutFields(complete, ar), {});
});

test("every required field is reported when left blank", () => {
  const blank = { name: "", phone: "", area: "", block: "", street: "", house: "" };
  const errors = validateCheckoutFields(blank, ar);
  assert.deepEqual(Object.keys(errors).sort(), [...CHECKOUT_REQUIRED_FIELDS].sort());
  for (const field of CHECKOUT_REQUIRED_FIELDS) assert.equal(errors[field], "هذا الحقل مطلوب.");
});

test("whitespace alone does not satisfy a required field", () => {
  const errors = validateCheckoutFields({ ...complete, house: "   " }, ar);
  assert.deepEqual(errors, { house: "هذا الحقل مطلوب." });
});

test("a missing area is required even though the select has a placeholder", () => {
  const errors = validateCheckoutFields({ ...complete, area: "" }, ar);
  assert.deepEqual(Object.keys(errors), ["area"]);
});

test("short values get a minimum-length message", () => {
  assert.deepEqual(validateCheckoutFields({ ...complete, name: "ع" }, ar), {
    name: "أدخل 2 أحرف على الأقل.",
  });
  assert.deepEqual(validateCheckoutFields({ ...complete, phone: "5000" }, ar), {
    phone: "أدخل 8 أحرف على الأقل.",
  });
});

test("notes stay optional", () => {
  assert.equal(CHECKOUT_REQUIRED_FIELDS.includes("notes"), false);
  assert.deepEqual(validateCheckoutFields({ ...complete, notes: "الطابق الثاني" }, ar), {});
});
