import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  expiryIsValid,
  formatCardNumber,
  formatExpiry,
  luhnCheck,
  validateCardFields,
} from "../src/lib/card-validation.ts";

const ar = (value) => value;

test("an empty card form reports every field as required", () => {
  const errors = validateCardFields({ holder: "", number: "", expiry: "" }, ar);
  assert.deepEqual(errors, {
    holder: "هذا الحقل مطلوب.",
    number: "هذا الحقل مطلوب.",
    expiry: "هذا الحقل مطلوب.",
  });
});

test("a card number must pass the checksum, not just be long", () => {
  assert.equal(luhnCheck("4111 1111 1111 1111"), true);
  assert.equal(luhnCheck("4111111111111112"), false);
  assert.equal(luhnCheck("123"), false);
  const errors = validateCardFields({ holder: "عميل اختبار", number: "4111 1111 1111 1112", expiry: "12/30" }, ar);
  assert.deepEqual(errors, { number: "رقم البطاقة غير صالح." });
});

test("an expiry date must be complete and in the future", () => {
  assert.equal(expiryIsValid("01/20"), false);
  assert.equal(expiryIsValid("13/30"), false);
  assert.equal(expiryIsValid("12"), false);
  assert.equal(expiryIsValid("12/30"), true);
  const errors = validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "01/20" }, ar);
  assert.deepEqual(errors, { expiry: "تاريخ انتهاء البطاقة غير صالح." });
});

test("a cardholder name shorter than three characters is rejected", () => {
  const errors = validateCardFields({ holder: "ع", number: "4111111111111111", expiry: "12/30" }, ar);
  assert.deepEqual(errors, { holder: "أدخل 3 أحرف على الأقل." });
});

test("complete card details pass with no errors", () => {
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111 1111 1111 1111", expiry: "12/30" }, ar),
    {},
  );
});

test("typed values are formatted as the shopper writes them", () => {
  assert.equal(formatCardNumber("4111111111111111"), "4111 1111 1111 1111");
  assert.equal(formatExpiry("1230"), "12/30");
  assert.equal(formatExpiry("12"), "12");
});
