import { test } from "bun:test";
import assert from "node:assert/strict";
import {
  expiryIsValid,
  formatCardNumber,
  formatCvv,
  formatExpiry,
  luhnCheck,
  validateCardFields,
} from "../src/lib/card-validation.ts";

const ar = (value) => value;

test("an empty card form reports every field as required", () => {
  const errors = validateCardFields({ holder: "", number: "", expiry: "", cvv: "" }, ar);
  assert.deepEqual(errors, {
    holder: "هذا الحقل مطلوب.",
    number: "هذا الحقل مطلوب.",
    expiry: "هذا الحقل مطلوب.",
    cvv: "هذا الحقل مطلوب.",
  });
});

test("a card number must pass the checksum, not just be long", () => {
  assert.equal(luhnCheck("4111 1111 1111 1111"), true);
  assert.equal(luhnCheck("4111111111111112"), false);
  assert.equal(luhnCheck("123"), false);
  const errors = validateCardFields({ holder: "عميل اختبار", number: "4111 1111 1111 1112", expiry: "12/30", cvv: "123" }, ar);
  assert.deepEqual(errors, { number: "رقم البطاقة غير صالح." });
});

test("an expiry date must be complete and in the future", () => {
  assert.equal(expiryIsValid("01/20"), false);
  assert.equal(expiryIsValid("13/30"), false);
  assert.equal(expiryIsValid("12"), false);
  assert.equal(expiryIsValid("12/30"), true);
  const errors = validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "01/20", cvv: "123" }, ar);
  assert.deepEqual(errors, { expiry: "تاريخ انتهاء البطاقة غير صالح." });
});

test("a cardholder name shorter than three characters is rejected", () => {
  const errors = validateCardFields({ holder: "ع", number: "4111111111111111", expiry: "12/30", cvv: "123" }, ar);
  assert.deepEqual(errors, { holder: "أدخل 3 أحرف على الأقل." });
});

test("a card security code must be exactly three digits", () => {
  const codeError = "رمز التحقق يجب أن يتكون من 3 أرقام.";
  for (const cvv of ["12", "1234", "12345", "12a"]) {
    assert.deepEqual(
      validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv }, ar, "card"),
      { cvv: codeError },
      `cvv=${cvv}`,
    );
  }
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv: "abcd" }, ar, "card"),
    { cvv: "هذا الحقل مطلوب." },
  );
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv: "123" }, ar, "card"),
    {},
  );
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv: "123" }, ar),
    {},
    "card is the default method",
  );
});

test("a KNET PIN must be exactly four digits", () => {
  const pinError = "الرقم السري لكي نت يجب أن يتكون من 4 أرقام.";
  for (const cvv of ["123", "12345", "12"]) {
    const errors = validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv }, ar, "knet");
    assert.deepEqual(errors, { cvv: pinError }, `cvv=${cvv}`);
  }
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111111111111111", expiry: "12/30", cvv: "1234" }, ar, "knet"),
    {},
  );
});

test("complete card details pass with no errors", () => {
  assert.deepEqual(
    validateCardFields({ holder: "عميل اختبار", number: "4111 1111 1111 1111", expiry: "12/30", cvv: "123" }, ar),
    {},
  );
});

test("typed values are formatted as the shopper writes them", () => {
  assert.equal(formatCardNumber("4111111111111111"), "4111 1111 1111 1111");
  assert.equal(formatExpiry("1230"), "12/30");
  assert.equal(formatExpiry("12"), "12");
  assert.equal(formatCvv("12a3 45"), "1234");
  assert.equal(formatCvv("12a3 45", 3), "123");
  assert.equal(formatCvv("9"), "9");
});
